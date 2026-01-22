import { GenerationForm } from '@/components/GenerationForm';

export default function HomePage() {
  return (
    <div className="container mx-auto px-4 py-12 max-w-3xl">
      {/* Header */}
      <div className="text-center mb-10">
        <h1 className="text-3xl font-bold text-slate-900 mb-3">
          Document Generator
        </h1>
        <p className="text-slate-600 max-w-xl mx-auto">
          Generate comprehensive technical documentation from API docs.
          Creates System Analysis, PRD, and Technical Design documents.
        </p>
      </div>

      {/* Form Card */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8">
        <GenerationForm />
      </div>

      {/* Info */}
      <div className="mt-8 text-center text-sm text-slate-500">
        <p>
          Documents are generated using Claude (Anthropic) for content generation
          and Llama (Groq) for URL content extraction.
        </p>
      </div>
    </div>
  );
}
