// Main Edge Function entry point for document generation
// Supports chunked generation with mode parameter for robust timeout handling

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { corsHeaders, handleCors } from '../_shared/cors.ts';
import { getSupabaseClient } from '../_shared/supabase-client.ts';
import { createErrorResponse, createSuccessResponse } from '../_shared/error-handler.ts';

import { LlmService } from './services/llm-service.ts';
import { ScraperService } from './services/scraper-service.ts';
import { JobService } from './services/job-service.ts';
import { ProgressService } from './services/progress-service.ts';
import { QualityService } from './services/quality-service.ts';
import { UrlDiscoveryService } from './services/url-discovery-service.ts';

import { SystemAnalysisAgent } from './agents/system-analysis-agent.ts';
import { PrdAgent } from './agents/prd-agent.ts';
import { TddAgent } from './agents/tdd-agent.ts';
import { RudAgent } from './agents/rud-agent.ts';
import { VerificationAgent } from './agents/verification-agent.ts';
import { PromptConfigService } from './services/prompt-config-service.ts';

import {
  validateUrl,
  validateApiKeys,
  analyzeContentQuality,
  buildErrorResponse,
  ErrorCode,
} from './utils/validation.ts';

type AgentType = 'system_analysis' | 'prd' | 'tdd' | 'rud' | 'verification';
type GenerationMode = 'extract' | 'generate_section' | 'generate_single_section' | 'full';

interface GenerateRequest {
  jobId: string;
  targetUrl: string;
  documentTypes: AgentType[];
  apiKeys: {
    anthropic: string;
    groq: string;
  };
  mode?: GenerationMode; // Operation mode
  sectionConfig?: {
    agentType: AgentType;
    sectionIndex?: number; // Generate specific section index (0-based)
  };
  options?: {
    platformName?: string;
    selectedVersion?: string;
    additionalNotes?: string;
    enableVerification?: boolean;
    enableQualityValidation?: boolean;
    promptConfigId?: string;
  };
}

// Timeout guards - keep operations short
const EXTRACT_TIMEOUT_MS = 60000; // 60 seconds for extraction
const SECTION_TIMEOUT_MS = 90000; // 90 seconds for section generation

serve(async (req: Request) => {
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  const startTime = Date.now();

  try {
    const supabase = getSupabaseClient();
    const request: GenerateRequest = await req.json();
    const { jobId, targetUrl, documentTypes, apiKeys, mode = 'full', sectionConfig, options } = request;

    // Validate required fields
    if (!jobId || !targetUrl || !documentTypes || !apiKeys) {
      return createErrorResponse('Missing required fields', 400);
    }

    // Validate API keys
    const apiKeyValidation = validateApiKeys(apiKeys);
    if (!apiKeyValidation.isValid) {
      return new Response(JSON.stringify(buildErrorResponse(
        apiKeyValidation.errorCode!,
        apiKeyValidation.errorMessage
      )), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Initialize services
    const jobService = new JobService(supabase);
    const progressService = new ProgressService(supabase);
    const scraperService = new ScraperService(supabase);
    const qualityService = new QualityService();
    const llmService = new LlmService({
      anthropicKey: apiKeys.anthropic,
      groqKey: apiKeys.groq,
    });

    // Route based on mode
    switch (mode) {
      case 'extract':
        return await handleExtraction(
          jobId, targetUrl, options,
          jobService, scraperService, llmService, supabase, startTime
        );

      case 'generate_section':
        if (!sectionConfig?.agentType) {
          return createErrorResponse('sectionConfig.agentType is required for generate_section mode', 400);
        }
        // Legacy mode - generates all sections (may timeout)
        return await handleSectionGeneration(
          jobId, sectionConfig.agentType, sectionConfig.sectionIndex,
          jobService, progressService, qualityService, llmService, supabase, startTime,
          options?.enableQualityValidation !== false,
          options?.promptConfigId
        );

      case 'generate_single_section':
        if (!sectionConfig?.agentType || sectionConfig.sectionIndex === undefined) {
          return createErrorResponse('sectionConfig.agentType and sectionConfig.sectionIndex are required for generate_single_section mode', 400);
        }
        return await handleSingleSectionGeneration(
          jobId, sectionConfig.agentType, sectionConfig.sectionIndex,
          jobService, progressService, qualityService, llmService, supabase, startTime,
          options?.promptConfigId
        );

      case 'full':
      default:
        // Legacy full generation - may timeout for complex documents
        return await handleFullGeneration(
          jobId, targetUrl, documentTypes, options,
          jobService, progressService, scraperService, qualityService, llmService, supabase, startTime
        );
    }

  } catch (error) {
    console.error('Generation error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    try {
      const supabase = getSupabaseClient();
      const jobService = new JobService(supabase);
      const request = await req.clone().json();
      if (request?.jobId) {
        await jobService.markFailed(request.jobId, errorMessage);
      }
    } catch (e) {
      console.error('Failed to update job status:', e);
    }

    return new Response(JSON.stringify(buildErrorResponse(ErrorCode.UNKNOWN_ERROR, errorMessage)), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

/**
 * Handle extraction-only mode - scrape URL and extract structured data
 * Now uses multi-page documentation crawling for comprehensive extraction
 */
async function handleExtraction(
  jobId: string,
  targetUrl: string,
  options: GenerateRequest['options'],
  jobService: JobService,
  scraperService: ScraperService,
  llmService: LlmService,
  supabase: ReturnType<typeof getSupabaseClient>,
  startTime: number
) {
  console.log(`[Extract] Starting multi-page extraction for job ${jobId}`);

  // Update job status
  await jobService.updateStatus(jobId, 'processing');

  // Validate URL
  const urlValidation = validateUrl(targetUrl);
  if (!urlValidation.isValid) {
    const errorResponse = buildErrorResponse(urlValidation.errorCode!, urlValidation.errorMessage);
    await jobService.markFailed(jobId, errorResponse.message);
    return new Response(JSON.stringify(errorResponse), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // Scrape initial URL
  console.log('[Extract] Scraping URL:', targetUrl);
  const rawContent = await scraperService.scrapeUrl(targetUrl);

  // URL Discovery - find best API docs URL
  const urlDiscoveryService = new UrlDiscoveryService(llmService);
  const discoveryResult = await urlDiscoveryService.discoverApiDocsUrl(targetUrl, rawContent);
  console.log('[Extract] Discovery result:', JSON.stringify(discoveryResult, null, 2));

  let finalRawContent = rawContent;
  let finalUrl = targetUrl;

  if (discoveryResult.discoveredUrl && discoveryResult.confidence >= 60) {
    console.log('[Extract] Found better API docs URL:', discoveryResult.discoveredUrl);
    finalUrl = discoveryResult.discoveredUrl;
    try {
      finalRawContent = await scraperService.scrapeUrl(discoveryResult.discoveredUrl);
    } catch (err) {
      console.warn('[Extract] Failed to scrape discovered URL, using original:', err);
      finalRawContent = rawContent;
      finalUrl = targetUrl;
    }
  }

  // Extract structured data with Groq (fast)
  console.log('[Extract] Extracting structured data with Groq...');
  const extractionPrompt = scraperService.buildExtractionPrompt(finalRawContent);
  const { content: extractedJson } = await llmService.extractWithGroq(extractionPrompt, { timeout: 45000 });

  let extractedData = llmService.parseJsonFromResponse(extractedJson) || {};
  extractedData = {
    ...extractedData,
    rawContent: finalRawContent,
    originalUrl: targetUrl,
    finalUrl: finalUrl,
    discoveryResult: {
      discoveredUrl: discoveryResult.discoveredUrl,
      isApiDocumentation: discoveryResult.isApiDocumentation,
      confidence: discoveryResult.confidence,
      alternativeUrls: discoveryResult.alternativeUrls,
      message: discoveryResult.message,
    },
    selectedVersion: options?.selectedVersion || extractedData.version,
    additionalNotes: options?.additionalNotes,
    platformName: options?.platformName || extractedData.platformName,
  };

  // Content quality analysis
  const contentQuality = analyzeContentQuality(extractedData);
  extractedData.contentQualityReport = contentQuality;

  // Check for marketing page
  if (contentQuality.contentType === 'marketing') {
    const errorResponse = buildErrorResponse(ErrorCode.MARKETING_PAGE_DETECTED);
    await jobService.markFailed(jobId, errorResponse.message, {
      contentQuality,
      suggestions: errorResponse.suggestions,
    });
    return new Response(JSON.stringify({ ...errorResponse, contentQuality }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // Save extracted data
  await jobService.saveExtractedData(jobId, extractedData);

  // Update job to indicate extraction complete
  await supabase
    .from('jobs')
    .update({
      status: 'processing',
      current_agent: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', jobId);

  const durationMs = Date.now() - startTime;
  console.log(`[Extract] Completed extraction in ${durationMs}ms`);

  return createSuccessResponse({
    success: true,
    jobId,
    phase: 'extraction',
    duration_ms: durationMs,
    platformName: extractedData.platformName,
    contentQuality: {
      score: contentQuality.overallScore,
      isApiDocumentation: contentQuality.isApiDocumentation,
    },
    nextStep: 'generate_section',
  });
}

/**
 * Handle section generation mode - generate one agent's sections
 */
async function handleSectionGeneration(
  jobId: string,
  agentType: AgentType,
  sectionIndex: number | undefined,
  jobService: JobService,
  progressService: ProgressService,
  qualityService: QualityService,
  llmService: LlmService,
  supabase: ReturnType<typeof getSupabaseClient>,
  startTime: number,
  enableQualityValidation: boolean,
  promptConfigId?: string
) {
  console.log(`[Generate] Starting ${agentType} generation for job ${jobId}`);

  // Get job with extracted data
  const { data: job, error: jobError } = await supabase
    .from('jobs')
    .select('*')
    .eq('id', jobId)
    .single();

  if (jobError || !job) {
    return createErrorResponse('Job not found', 404);
  }

  if (!job.extracted_data) {
    return createErrorResponse('Extraction must be completed first', 400);
  }

  const extractedData = job.extracted_data as Record<string, unknown>;

  // Update current agent
  await supabase
    .from('jobs')
    .update({
      status: 'processing',
      current_agent: agentType,
      updated_at: new Date().toISOString(),
    })
    .eq('id', jobId);

  // Get previous results for context
  const previousResults: Record<string, unknown> = {};
  if (job.system_analysis_result) {
    previousResults.systemAnalysis = job.system_analysis_result;
  }
  if (job.prd_result) {
    previousResults.prd = job.prd_result;
  }

  // Create prompt config service if custom prompts are requested
  const promptConfigService = promptConfigId ? new PromptConfigService(supabase) : undefined;

  // Create and run the appropriate agent
  let result;
  let agent;

  switch (agentType) {
    case 'system_analysis':
      agent = new SystemAnalysisAgent(llmService, progressService, qualityService, promptConfigService, promptConfigId);
      result = enableQualityValidation
        ? await agent.generateWithValidation(jobId, extractedData)
        : await agent.generate(jobId, extractedData);
      await jobService.saveAgentResult(jobId, 'system_analysis', result, result.totalTokens);
      break;

    case 'prd':
      agent = new PrdAgent(llmService, progressService, qualityService, promptConfigService, promptConfigId);
      result = enableQualityValidation
        ? await agent.generateWithValidation(jobId, extractedData, previousResults)
        : await agent.generate(jobId, extractedData, previousResults);
      await jobService.saveAgentResult(jobId, 'prd', result, result.totalTokens);
      break;

    case 'tdd':
      agent = new TddAgent(llmService, progressService, qualityService, promptConfigService, promptConfigId);
      result = enableQualityValidation
        ? await agent.generateWithValidation(jobId, extractedData, previousResults)
        : await agent.generate(jobId, extractedData, previousResults);
      await jobService.saveAgentResult(jobId, 'tdd', result, result.totalTokens);
      break;

    case 'rud':
      agent = new RudAgent(llmService, progressService, qualityService, promptConfigService, promptConfigId);
      result = enableQualityValidation
        ? await agent.generateWithValidation(jobId, extractedData, previousResults)
        : await agent.generate(jobId, extractedData, previousResults);
      await jobService.saveAgentResult(jobId, 'rud', result, result.totalTokens);
      break;

    case 'verification':
      // Get all results for verification
      const { data: jobWithResults } = await supabase
        .from('jobs')
        .select('system_analysis_result, prd_result, tdd_result, rud_result')
        .eq('id', jobId)
        .single();

      const allResults: Record<string, unknown> = {};
      if (jobWithResults?.system_analysis_result) {
        allResults.system_analysis = jobWithResults.system_analysis_result;
      }
      if (jobWithResults?.prd_result) {
        allResults.prd = jobWithResults.prd_result;
      }
      if (jobWithResults?.tdd_result) {
        allResults.tdd = jobWithResults.tdd_result;
      }
      if (jobWithResults?.rud_result) {
        allResults.rud = jobWithResults.rud_result;
      }

      const verificationAgent = new VerificationAgent(llmService, progressService);
      result = await verificationAgent.verify(jobId, extractedData, allResults);

      await supabase
        .from('jobs')
        .update({
          verification_result: result,
          verification_status: result.verificationStatus,
          quality_score: result.overallQualityScore,
          updated_at: new Date().toISOString(),
        })
        .eq('id', jobId);
      break;

    default:
      return createErrorResponse(`Unknown agent type: ${agentType}`, 400);
  }

  const durationMs = Date.now() - startTime;
  console.log(`[Generate] ${agentType} completed in ${durationMs}ms`);

  return createSuccessResponse({
    success: true,
    jobId,
    phase: 'generation',
    agentType,
    duration_ms: durationMs,
    tokens_used: result.totalTokens,
    quality_score: result.overallQualityScore,
    sections_count: result.sections?.length || 0,
  });
}

/**
 * Handle single section generation mode - generates ONE section at a time
 * This is the robust approach for staying within edge function timeouts
 */
async function handleSingleSectionGeneration(
  jobId: string,
  agentType: AgentType,
  sectionIndex: number,
  jobService: JobService,
  progressService: ProgressService,
  qualityService: QualityService,
  llmService: LlmService,
  supabase: ReturnType<typeof getSupabaseClient>,
  startTime: number,
  promptConfigId?: string
) {
  console.log(`[SingleSection] Generating ${agentType} section ${sectionIndex} for job ${jobId}`);

  // Get job with extracted data and existing results
  const { data: job, error: jobError } = await supabase
    .from('jobs')
    .select('*')
    .eq('id', jobId)
    .single();

  if (jobError || !job) {
    return createErrorResponse('Job not found', 404);
  }

  if (!job.extracted_data) {
    return createErrorResponse('Extraction must be completed first', 400);
  }

  const extractedData = job.extracted_data as Record<string, unknown>;

  // Update current agent
  await supabase
    .from('jobs')
    .update({
      status: 'processing',
      current_agent: agentType,
      updated_at: new Date().toISOString(),
    })
    .eq('id', jobId);

  // Get existing sections from the result (if any)
  const resultKey = `${agentType}_result` as keyof typeof job;
  const existingResult = job[resultKey] as { sections?: Array<{ id: string; title: string; content: string; order: number }> } | null;
  const existingSections = existingResult?.sections || [];

  // Get previous agent results for context
  const previousResults: Record<string, unknown> = {};
  if (job.system_analysis_result) {
    previousResults.systemAnalysis = job.system_analysis_result;
  }
  if (job.prd_result) {
    previousResults.prd = job.prd_result;
  }
  if (job.tdd_result) {
    previousResults.tdd = job.tdd_result;
  }

  // Create prompt config service if custom prompts are requested
  const promptConfigService = promptConfigId ? new PromptConfigService(supabase) : undefined;

  // Create the appropriate agent
  let agent: SystemAnalysisAgent | PrdAgent | TddAgent | RudAgent;
  switch (agentType) {
    case 'system_analysis':
      agent = new SystemAnalysisAgent(llmService, progressService, qualityService, promptConfigService, promptConfigId);
      break;
    case 'prd':
      agent = new PrdAgent(llmService, progressService, qualityService, promptConfigService, promptConfigId);
      break;
    case 'tdd':
      agent = new TddAgent(llmService, progressService, qualityService, promptConfigService, promptConfigId);
      break;
    case 'rud':
      agent = new RudAgent(llmService, progressService, qualityService, promptConfigService, promptConfigId);
      break;
    default:
      return createErrorResponse(`Unsupported agent type for single section: ${agentType}`, 400);
  }

  // Generate the single section
  const { section, tokensUsed, isLastSection } = await agent.generateSingleSection(
    jobId,
    sectionIndex,
    extractedData,
    existingSections,
    previousResults
  );

  // Merge with existing sections
  const updatedSections = [...existingSections.filter(s => s.id !== section.id), section];
  updatedSections.sort((a, b) => a.order - b.order);

  // Calculate total tokens
  const existingTokens = (existingResult as { totalTokens?: number })?.totalTokens || 0;
  const totalTokens = existingTokens + tokensUsed;

  // Build updated result
  const updatedResult = {
    sections: updatedSections,
    totalTokens,
    generatedAt: new Date().toISOString(),
    completedSections: updatedSections.length,
    totalSections: agent.getSectionCount(),
    isComplete: isLastSection,
  };

  // Save the updated result
  await jobService.saveAgentResult(jobId, agentType, updatedResult, totalTokens);

  const durationMs = Date.now() - startTime;
  console.log(`[SingleSection] ${agentType} section ${sectionIndex} completed in ${durationMs}ms`);

  return createSuccessResponse({
    success: true,
    jobId,
    phase: 'single_section',
    agentType,
    sectionIndex,
    sectionId: section.id,
    sectionTitle: section.title,
    duration_ms: durationMs,
    tokens_used: tokensUsed,
    completedSections: updatedSections.length,
    totalSections: agent.getSectionCount(),
    isLastSection,
    nextSectionIndex: isLastSection ? null : sectionIndex + 1,
  });
}

/**
 * Handle full generation mode (legacy) - may timeout for complex documents
 */
async function handleFullGeneration(
  jobId: string,
  targetUrl: string,
  documentTypes: AgentType[],
  options: GenerateRequest['options'],
  jobService: JobService,
  progressService: ProgressService,
  scraperService: ScraperService,
  qualityService: QualityService,
  llmService: LlmService,
  supabase: ReturnType<typeof getSupabaseClient>,
  startTime: number
) {
  console.log(`[Full] Starting full generation for job ${jobId} (may timeout)`);

  // Update job status
  await jobService.updateStatus(jobId, 'processing');

  // Step 1: Extract
  const extractResult = await handleExtraction(
    jobId, targetUrl, options,
    jobService, scraperService, llmService, supabase, startTime
  );

  // Check if extraction failed
  const extractData = await extractResult.json();
  if (!extractData.success) {
    return new Response(JSON.stringify(extractData), {
      status: extractResult.status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // Get extracted data
  const { data: job } = await supabase
    .from('jobs')
    .select('extracted_data')
    .eq('id', jobId)
    .single();

  if (!job?.extracted_data) {
    return createErrorResponse('Extraction failed', 500);
  }

  // Step 2: Generate each document type
  const enableQualityValidation = options?.enableQualityValidation !== false;
  const generationTypes = documentTypes.filter(t => t !== 'verification');

  for (const agentType of generationTypes) {
    console.log(`[Full] Generating ${agentType}...`);
    await handleSectionGeneration(
      jobId, agentType, undefined,
      jobService, progressService, qualityService, llmService, supabase, Date.now(),
      enableQualityValidation,
      options?.promptConfigId
    );
  }

  // Step 3: Verification (if requested)
  if (options?.enableVerification !== false && generationTypes.length > 0) {
    console.log('[Full] Running verification...');
    await handleSectionGeneration(
      jobId, 'verification', undefined,
      jobService, progressService, qualityService, llmService, supabase, Date.now(),
      enableQualityValidation,
      options?.promptConfigId
    );
  }

  // Mark as completed
  await jobService.updateStatus(jobId, 'completed');

  const durationMs = Date.now() - startTime;
  console.log(`[Full] Completed in ${durationMs}ms`);

  return createSuccessResponse({
    success: true,
    jobId,
    phase: 'complete',
    duration_ms: durationMs,
    document_types: documentTypes,
  });
}
