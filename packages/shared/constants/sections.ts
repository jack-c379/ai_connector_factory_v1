// Section display names and metadata

export const SECTION_DISPLAY_NAMES: Record<string, string> = {
  // System Analysis sections
  overview: 'Platform Overview',
  authentication: 'Authentication',
  api_architecture: 'API Architecture',
  api_objects: 'API Objects',
  pagination: 'Pagination & Rate Limits',
  error_handling: 'Error Handling',
  data_types: 'Data Types',
  sync_strategies: 'Sync Strategies',
  connector_design: 'Connector Design',
  recommendations: 'Recommendations',

  // PRD sections
  executive_summary: 'Executive Summary',
  problem_statement: 'Problem Statement',
  goals_objectives: 'Goals & Objectives',
  user_stories: 'User Stories',
  functional_requirements: 'Functional Requirements',
  technical_requirements: 'Technical Requirements',
  api_integration: 'API Integration',
  success_metrics: 'Success Metrics',
  timeline: 'Timeline',
  risks: 'Risks',

  // TDD sections
  supported_objects: 'Supported Objects',
  fetching_methods: 'Fetching Methods',
  data_type_mapping: 'Data Type Mapping',
  rate_limits: 'Rate Limits',
  batching_strategies: 'Batching Strategies',
  implementation_approach: 'Implementation Approach',
};

export const SECTION_ICONS: Record<string, string> = {
  overview: 'FileText',
  authentication: 'Shield',
  api_architecture: 'GitBranch',
  api_objects: 'Database',
  pagination: 'List',
  error_handling: 'AlertTriangle',
  data_types: 'Hash',
  sync_strategies: 'RefreshCw',
  connector_design: 'Box',
  recommendations: 'CheckSquare',
  executive_summary: 'FileText',
  problem_statement: 'HelpCircle',
  goals_objectives: 'Target',
  user_stories: 'Users',
  functional_requirements: 'CheckCircle',
  technical_requirements: 'Settings',
  api_integration: 'Plug',
  success_metrics: 'TrendingUp',
  timeline: 'Calendar',
  risks: 'AlertCircle',
  supported_objects: 'Layers',
  fetching_methods: 'Download',
  data_type_mapping: 'ArrowLeftRight',
  rate_limits: 'Gauge',
  batching_strategies: 'Package',
  implementation_approach: 'Wrench',
};
