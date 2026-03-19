"use client";

import React, { useState, useEffect, useRef, memo } from "react";
import { downloadSeoReport } from "@/lib/seo-report";
import {
    MessageSquare, Send, Code2, Palette, Search,
    Trash2, Copy, Monitor, StopCircle, X, Zap, Ghost,
    Wand2, LayoutPanelLeft, Play, Orbit, Plus, Key, ShieldCheck, Wrench, FileText, Users
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { Download, Github } from "lucide-react";
import { downloadArtifactAsZip, pushToGithub } from "@/lib/artifact-utils";
import { cn } from "@/lib/utils";
import { AIAssistMessage } from "@/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import useStore from "@/lib/store";
import { translations } from "@/lib/i18n/translations";
import modelAdapter from "@/lib/services/adapter-instance";

// --- Types ---

interface PreviewData {
    type: string;
    data: string;
    language?: string;
    isStreaming?: boolean;
}

// --- Specialized Components ---

/**
 * A ultra-stable iframe wrapper that avoids hydration issues
 * and provides a WOW visual experience.
 */

// Error Boundary for Canvas crashes
class CanvasErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean, error: string | null }> {
    constructor(props: { children: React.ReactNode }) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error: Error) {
        return { hasError: true, error: error.message };
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="h-full flex flex-col items-center justify-center bg-[#0b1414] p-8 text-center rounded-b-2xl">
                    <StopCircle className="h-10 w-10 text-red-500/40 mb-4" />
                    <h4 className="text-xs font-black uppercase tracking-widest text-red-400 mb-2">Canvas Crashed</h4>
                    <p className="text-[10px] font-mono text-slate-500 max-w-xs">{this.state.error}</p>
                    <button
                        onClick={() => this.setState({ hasError: false, error: null })}
                        className="mt-4 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-blue-400 border border-blue-500/30 rounded-xl hover:bg-blue-500/10 transition-colors"
                    >
                        Try Again
                    </button>
                </div>
            );
        }
        return this.props.children;
    }
}
const BuildingArtifact = ({ type }: { type: string }) => {
    const [progress, setProgress] = useState(0);
    const steps = [
        "Initializing neural links...",
        "Scaffolding architecture...",
        "Writing logic blocks...",
        "Injecting dynamic modules...",
        "Finalizing interactive layers..."
    ];
    const [currentStep, setCurrentStep] = useState(0);

    useEffect(() => {
        const interval = setInterval(() => {
            setProgress(p => (p < 95 ? p + (100 - p) * 0.1 : p));
            setCurrentStep(s => (s < steps.length - 1 ? s + 1 : s));
        }, 2000);
        return () => clearInterval(interval);
    }, []);

    return (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#0b1414] text-white p-8 animate-in fade-in duration-500 rounded-b-2xl">
            <div className="relative w-24 h-24 mb-10">
                <div className="absolute inset-0 border-4 border-blue-500/10 rounded-full" />
                <div className="absolute inset-0 border-4 border-blue-500 rounded-full animate-spin border-t-transparent" />
                <Orbit className="absolute inset-0 m-auto h-12 w-12 text-blue-400 animate-pulse" />
            </div>

            <h3 className="text-2xl font-black uppercase tracking-[0.3em] mb-4 text-white drop-shadow-lg">
                Building <span className="text-blue-500">{type}</span>
            </h3>

            <div className="w-full max-w-sm h-1.5 bg-slate-800/50 rounded-full overflow-hidden mb-10 backdrop-blur-sm border border-white/5">
                <div className="h-full bg-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.5)] transition-all duration-700 ease-out" style={{ width: `${progress}%` }} />
            </div>

            <div className="space-y-4 w-full max-w-xs">
                {steps.map((step, idx) => (
                    <div key={idx} className={`flex items-center gap-4 transition-all duration-500 ${idx <= currentStep ? 'opacity-100' : 'opacity-20'}`}>
                        <div className={`h-2 w-2 rounded-full ${idx <= currentStep ? 'bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]' : 'bg-slate-700'}`} />
                        <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-300">
                            {step}
                        </span>
                        {idx < currentStep && <Zap className="h-3.5 w-3.5 text-blue-400 animate-pulse ml-auto" />}
                    </div>
                ))}
            </div>
        </div>
    );
};
const LiveCanvas = memo(({ data, type, isStreaming }: { data: string, type: string, isStreaming: boolean }) => {
    const iframeRef = useRef<HTMLIFrameElement>(null);
    const [renderError, setRenderError] = useState<string | null>(null);

    useEffect(() => {
        if (!iframeRef.current || !data || isStreaming) return;
        setRenderError(null);

        // Decode HTML entities if present
        const isEncodedHtml = data.includes("&lt;") && data.includes("&gt;");
        const normalized = isEncodedHtml
            ? data
                .replace(/&lt;/g, "<")
                .replace(/&gt;/g, ">")
                .replace(/&amp;/g, "&")
                .replace(/&quot;/g, "\"")
                .replace(/&#39;/g, "'")
            : data;

        // Check if the content is a full HTML document or a fragment
        const trimmed = normalized.trim();
        const isFullDocument = /^<!DOCTYPE/i.test(trimmed) || /^<html/i.test(trimmed);
        const hasHeadTag = /<head[\s>]/i.test(normalized);
        const isReactLike = normalized.includes("import React") || normalized.includes("useState") || normalized.includes("useEffect") || /<[A-Z][\s\S]*>/.test(normalized);

        let doc: string;
        try {
            if (isFullDocument) {
                // If it's a full document, inject Tailwind CSS but keep the structure
                const reactScripts = isReactLike ? `
                    <script src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
                    <script src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
                    <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
                ` : "";

                if (hasHeadTag) {
                    doc = normalized.replace(/<head>/i, `<head>
                        ${reactScripts}
                        <script src="https://cdn.tailwindcss.com"></script>
                        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;600;700;800&display=swap">
                    `);
                } else {
                    doc = normalized.replace(/<html[^>]*>/i, (match) => `${match}
                        <head>
                            ${reactScripts}
                            <script src="https://cdn.tailwindcss.com"></script>
                            <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;600;700;800&display=swap">
                        </head>
                    `);
                }
            } else if (isReactLike) {
                // Specialized React Runner for fragments/components
                const cleanedCode = normalized
                    .replace(/import\s+(?:React\s*,\s*)?{?([\s\S]*?)}?\s+from\s+['"]react['"];?/g, "const { $1 } = React;")
                    .replace(/import\s+React\s+from\s+['"]react['"];?/g, "/* React already global */")
                    .replace(/import\s+[\s\S]*?from\s+['"]lucide-react['"];?/g, "const { ...lucide } = window.lucide || {};")
                    .replace(/export\s+default\s+/g, "const MainComponent = ");

                // Try to find the component name to render
                const componentMatch = cleanedCode.match(/const\s+([A-Z]\w+)\s*=\s*\(\)\s*=>/);
                const mainComponent = componentMatch ? componentMatch[1] : (cleanedCode.includes("MainComponent") ? "MainComponent" : null);

                doc = `
                    <!DOCTYPE html>
                    <html class="dark">
                      <head>
                        <meta charset="utf-8">
                        <meta name="viewport" content="width=device-width, initial-scale=1">
                        <script src="https://cdn.tailwindcss.com"></script>
                        <script src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
                        <script src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
                        <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
                        <script src="https://unpkg.com/lucide@latest"></script>
                        <style>
                           body { margin: 0; padding: 20px; font-family: sans-serif; background: #0b1414; color: white; }
                           #root { min-height: 100vh; }
                        </style>
                      </head>
                      <body>
                        <div id="root"></div>
                        <script type="text/babel">
                            ${cleanedCode}
                            
                            ${mainComponent ? `
                            const root = ReactDOM.createRoot(document.getElementById('root'));
                            root.render(React.createElement(${mainComponent}));
                            ` : `
                            // No clear component found to mount, executing raw code
                            `}
                        </script>
                      </body>
                    </html>
                `;
            } else {
                // Wrap fragments in a styled container
                doc = `
                    <!DOCTYPE html>
                    <html class="dark">
                      <head>
                        <meta charset="utf-8">
                        <meta name="viewport" content="width=device-width, initial-scale=1">
                        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;600;700;800&display=swap">
                        <script src="https://cdn.tailwindcss.com"></script>
                        <script>
                          tailwind.config = {
                            darkMode: 'class',
                            theme: {
                              extend: {
                                colors: {
                                  primary: { 50: '#ecfdf3', 100: '#d1fae5', 200: '#a7f3d0', 300: '#6ee7b7', 400: '#34d399', 500: '#10b981', 600: '#059669', 700: '#047857', 800: '#065f46', 900: '#064e3b', 950: '#022c22' }
                                }
                              }
                            }
                          }
                        </script>
                        <style>
                          ::-webkit-scrollbar { width: 8px; }
                          ::-webkit-scrollbar-track { background: transparent; }
                          ::-webkit-scrollbar-thumb { background: #115e59; border-radius: 4px; }
                          ::-webkit-scrollbar-thumb:hover { background: #0f766e; }
                          body {
                            margin: 0; 
                            padding: 24px; 
                            font-family: "Space Grotesk", "IBM Plex Sans", system-ui, sans-serif;
                            background: #f8fafc; 
                            color: #1e293b;
                            min-height: 100vh;
                          }
                        </style>
                      </head>
                      <body>
                        ${normalized}
                      </body>
                    </html>
                `;
            }

            if (iframeRef.current) {
                iframeRef.current.srcdoc = doc;
            }
        } catch (e) {
            console.error("Canvas Render Error:", e);
            setRenderError(e instanceof Error ? e.message : "Internal rendering failure");
        }
    }, [data, type, isStreaming]);

    return (
        <div className="w-full h-full relative group bg-[#0b1414] overflow-hidden rounded-b-2xl">
            {isStreaming && <BuildingArtifact type={type} />}

            {renderError ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-12 text-center animate-in zoom-in-95 duration-300">
                    <StopCircle className="h-10 w-10 text-red-500/40 mb-5" />
                    <h4 className="text-xs font-black uppercase tracking-[0.2em] text-red-400 mb-3">Runtime Execution Error</h4>
                    <p className="text-[9px] font-mono text-slate-500 max-w-sm border border-red-500/10 bg-red-500/5 p-4 rounded-xl leading-relaxed">
                        {renderError}
                    </p>
                    <Button
                        variant="ghost"
                        size="sm"
                        className="mt-6 text-[9px] font-black uppercase tracking-widest text-slate-400 hover:text-white"
                        onClick={() => window.location.reload()}
                    >
                        Try Refreshing Page
                    </Button>
                </div>
            ) : (
                <iframe
                    ref={iframeRef}
                    title="Canvas Preview"
                    className={`w-full h-full border-none bg-[#0b1414] shadow-inner transition-all duration-1000 ${isStreaming ? 'opacity-0 scale-95 blur-sm' : 'opacity-100 scale-100 blur-0'}`}
                    sandbox="allow-scripts"
                />
            )}

            {isStreaming && (
                <div className="absolute inset-x-0 bottom-0 h-1 bg-blue-500/20 overflow-hidden">
                    <div className="h-full bg-blue-500 animate-[loading_1.5s_infinite]" />
                </div>
            )}
        </div>
    );
});

LiveCanvas.displayName = "LiveCanvas";

const ThinkingIndicator = () => (
    <div className="flex items-center gap-1.5 px-4 py-3 bg-white dark:bg-[#0f1a1a]/80 border border-blue-100/70 dark:border-blue-900/50 rounded-2xl rounded-tl-none shadow-sm backdrop-blur-xl animate-in fade-in duration-300">
        <div className="flex gap-1">
            <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce [animation-delay:-0.3s]" />
            <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce [animation-delay:-0.15s]" />
            <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" />
        </div>
        <span className="text-[10px] font-black text-blue-700/60 dark:text-blue-200/60 uppercase tracking-widest ml-2">Neural Link Thinking...</span>
    </div>
);

// --- Helper Functions ---

function parseStreamingContent(text: string, currentAgent: string) {
    let agent = currentAgent;
    let preview: PreviewData | null = null;
    let chatDisplay = text.trim();
    let status: string | null = null;
    let suggestedAgent: string | null = null;

    const decodeHtml = (value: string) => value
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, "\"")
        .replace(/&#39;/g, "'");
    const stripFences = (value: string) => {
        const fenced = value.match(/```(?:html|css|javascript|tsx|jsx|md|markdown)?\s*([\s\S]*?)```/i);
        return fenced ? fenced[1].trim() : value.trim();
    };

    // 1. Detect SUGGEST_AGENT marker (user can choose to switch)
    const suggestMatch = text.match(/\[SUGGEST_AGENT:([\w-]+)\]/i);
    if (suggestMatch) suggestedAgent = suggestMatch[1].toLowerCase();

    // 2. Detect Agent (be flexible with brackets and keywords like APP/WEB/SEO)
    // NOTE: We only respect agent switches if explicitly requested via [AGENT:xxx]
    // Auto-switching is disabled to prevent unwanted agent changes
    const agentMatch = text.match(/\[+(?:AGENT|content|seo|smm|pm|code|design|web|app):([\w-]+)\]+/i);
    if (agentMatch) agent = agentMatch[1].toLowerCase();

    // 2. Detect Preview (flexible brackets)
    const previewMatch = text.match(/\[+PREVIEW:([\w-]+):?([\w-]+)?\]+([\s\S]*?)(?:\[\/(?:PREVIEW|APP|WEB|SEO|CODE|DESIGN|SMM|PM|CONTENT)\]+|$)/i);
    if (previewMatch) {
        preview = {
            type: previewMatch[1],
            language: previewMatch[2] || "text",
            data: previewMatch[3].trim(),
            isStreaming: !/\[\/(?:PREVIEW|APP|WEB|SEO|CODE|DESIGN|SMM|PM|CONTENT)\]+/i.test(text)
        };
        if (preview.isStreaming) {
            const isUpdate = text.toLowerCase().includes("update") || text.toLowerCase().includes("fix") || text.toLowerCase().includes("change");
            status = isUpdate ? `Applying surgical edits to ${preview.type}...` : `Generating ${preview.type} artifact...`;
        }
    }

    // 3. Clean display text - hide all tag-like sequences and their partials
    chatDisplay = text
        // Hide complete tags (flexible brackets), including SUGGEST_AGENT
        .replace(/\[+(?:AGENT|SUGGEST_AGENT|content|seo|smm|pm|code|design|web|app|PREVIEW|APP|WEB|SEO|CODE|DESIGN|SMM|PM|CONTENT|PREV|WEB_AUDIT|WEB_SEARCH):?[\w-]*:?https?:\/\/[^\]]*\]+/gi, "").replace(/\[+(?:AGENT|SUGGEST_AGENT|content|seo|smm|pm|code|design|web|app|PREVIEW|APP|WEB|SEO|CODE|DESIGN|SMM|PM|CONTENT|PREV|WEB_AUDIT|WEB_SEARCH):?[\w-]*:?[\w-]*\]+/gi, "")
        // Hide content inside preview block (cleanly)
        .replace(/\[+PREVIEW:[\w-]+:?[\w-]+?\]+[\s\S]*?(?:\[\/(?:PREVIEW|APP|WEB|SEO|CODE|DESIGN|SMM|PM|CONTENT)\]+|$)/gi, "")
        // Hide closing tags
        .replace(/\[\/(?:PREVIEW|APP|WEB|SEO|CODE|DESIGN|SMM|PM|CONTENT)\]+/gi, "")
        // Hide PLAN tags from chat display
        .replace(/\[PLAN\][\s\S]*?\[\/PLAN\]/gi, "")
        .replace(/\[PLAN\][\s\S]*?$/gi, "")
        // Hide ANY partial tag sequence at the very end (greedy)
        .replace(/\[+[^\]]*$/g, "")
        .trim();

    if (!preview) {
        const fenced = text.match(/```(html|css|javascript|typescript|tsx|jsx|md|markdown)\s*([\s\S]*?)```/i);
        if (fenced) {
            const language = fenced[1].toLowerCase();
            const data = fenced[2].trim();
            const isReactLike = data.includes("import React") || data.includes("useState") || /<[A-Z][\s\S]*>/.test(data);

            preview = {
                type: (language === "html" || isReactLike) ? "app" : "code",
                language,
                data,
                isStreaming: false
            };
        }
    }

    if (preview) {
        const htmlSignal = preview.data.toLowerCase().includes("<!doctype") || preview.data.toLowerCase().includes("<html");
        const isHtmlLike = ["web", "app", "design", "html", "ui"].includes(preview.type) || preview.language === "html" || htmlSignal;
        if (htmlSignal && preview.type === "code") {
            preview.type = "web";
        }
        if (isHtmlLike) {
            preview.data = decodeHtml(stripFences(preview.data));
        }

        // CRITICAL: Strip any change log that leaked into preview data
        // The change log should be in chat, not rendered in canvas
        preview.data = preview.data
            // Strip closing tags followed by change logs
            .replace(/\[\/[a-z]+:[a-z]+\]\s*\*?\*?Change\s*Log:?\*?\*?[\s\S]*$/i, '')
            // Strip change log sections at end (various formats)
            .replace(/\n\s*\*?\*?\s*Change\s*Log\s*:?\s*\*?\*?\s*\n[\s\S]*$/i, '')
            .replace(/\n\s*##+\s*Change\s*Log[\s\S]*$/i, '')
            .replace(/\n\s*---+\s*\n\s*\*?\*?Change\s*Log[\s\S]*$/i, '')
            // Strip "Changes Made:" or similar sections
            .replace(/\n\s*\*?\*?\s*Changes\s*(Made|Applied|Implemented)\s*:?\s*\*?\*?\s*\n[\s\S]*$/i, '')
            // Strip update/modification logs
            .replace(/\n\s*\*?\*?\s*Updates?\s*:?\s*\*?\*?\s*\n\s*[-*]\s+[\s\S]*$/i, '')
            // Final catch - any markdown list at the very end that looks like changes
            .replace(/\*?\*?Change\s*Log:?\*?\*?[\s\S]*$/i, function (match) {
                // Only strip if it's at the end and looks like a change log section
                if (match.length > 500) return match; // Probably part of the app, not a log
                return '';
            })
            .trim();
    }

    if (!preview && !text.includes("[PREVIEW")) {
        const htmlDoc = text.match(/<!doctype\s+html[\s\S]*$/i) || text.match(/<html[\s\S]*$/i);
        if (htmlDoc) {
            preview = {
                type: "web",
                language: "html",
                data: decodeHtml(stripFences(htmlDoc[0])),
                isStreaming: false
            };
        }
    }

    if (!chatDisplay && preview && preview.isStreaming) {
        chatDisplay = "Rendering live artifact...";
    }

    return { chatDisplay, preview, agent, status, suggestedAgent };
}

// --- Plan Parser ---
function parsePlanFromResponse(text: string): { plan: Record<string, any> | null; cleanedText: string } {
    let plan: Record<string, any> | null = null;
    let cleanedText = text;
    const planTagMatch = text.match(/\[PLAN\]([\s\S]*?)\[\/PLAN\]/i);
    if (planTagMatch) {
        try {
            const d = JSON.parse(planTagMatch[1].trim());
            plan = { rawText: d.summary || d.description || "", architecture: d.architecture || "", techStack: Array.isArray(d.techStack) ? d.techStack : [], files: Array.isArray(d.files) ? d.files : [], steps: Array.isArray(d.steps) ? d.steps : [] };
            cleanedText = text.replace(/\[PLAN\][\s\S]*?\[\/PLAN\]/i, "").trim();
            return { plan, cleanedText };
        } catch (e) { /* not JSON */ }
    }
    const pLines = text.split("\n");
    let arch = "", stack: string[] = [], filesL: string[] = [], stepsL: string[] = [], summaryL: string[] = [];
    let section = "";
    for (const ln of pLines) {
        const s = ln.trim();
        if (/^#+\s*(?:technical\s*)?architecture/i.test(s)) { section = "arch"; continue; }
        if (/^#+\s*(?:tech\s*stack|technologies|frameworks)/i.test(s)) { section = "stack"; continue; }
        if (/^#+\s*(?:files|modules|components|pages)/i.test(s)) { section = "files"; continue; }
        if (/^#+\s*(?:steps|implementation|tasks|action\s*plan|timeline)/i.test(s)) { section = "steps"; continue; }
        if (/^#+/.test(s)) { if (section && section !== "summary") section = "summary"; continue; }
        if (section === "arch" && s) arch += s + " ";
        else if (section === "stack") { const m = s.match(/^[-*`\s]*(.+)/); if (m) stack.push(m[1].replace(/[`*_]/g, "").trim()); }
        else if (section === "files") { const m = s.match(/^[-*]\s*(.+)/); if (m) filesL.push(m[1].replace(/[`*_]/g, "").trim()); }
        else if (section === "steps") { const m = s.match(/\d+\.\s*(.+)/) || s.match(/^[-*]\s*(.+)/); if (m) stepsL.push(m[1].replace(/[`*_]/g, "").trim()); }
        else if (!section && s && !/^#/.test(s)) summaryL.push(s);
    }
    if (arch || stack.length || filesL.length || stepsL.length) {
        plan = { rawText: summaryL.slice(0, 10).join("\n").trim(), architecture: arch.trim(), techStack: stack, files: filesL, steps: stepsL };
    }
    return { plan, cleanedText };
}

// --- Main Component ---

export default function AIAssist({ vibeMode = false }: { vibeMode?: boolean } = {}) {
    const {
        language,
        aiAssistTabs,
        activeTabId,
        setActiveTabId,
        addAIAssistTab,
        removeAIAssistTab,
        updateActiveTab,
        updateTabById,
        selectedProvider,
        selectedModels,
        setSelectedModel,
        setSelectedProvider,
        githubToken,
        setGithubToken
    } = useStore();
    const t = translations[language].aiAssist;
    const common = translations[language].common;
    // Vibe mode: override labels
    const _vibe = vibeMode ? { studioTitle: "Vibe Architect", studioDesc: "Describe your vision. Get plans, code, and live previews." } : {};

    const activeTab = aiAssistTabs?.find(tab => tab.id === activeTabId) || aiAssistTabs?.[0] || {
        id: 'default',
        title: t.newChat,
        history: [],
        currentAgent: 'general',
        previewData: null,
        showCanvas: false
    };
    const aiAssistHistory = activeTab?.history || [];

    const [input, setInput] = useState("");
    const [isProcessing, setIsProcessing] = useState(false);
    const [webSearchEnabled, setWebSearchEnabled] = useState(false);
    const [currentAgent, setCurrentAgent] = useState(activeTab?.currentAgent || "general");
    const [previewData, setPreviewData] = useState<PreviewData | null>(activeTab?.previewData || null);
    const [availableModels, setAvailableModels] = useState<string[]>([]);
    const [showCanvas, setShowCanvas] = useState(activeTab?.showCanvas === true);
    const [viewMode, setViewMode] = useState<"preview" | "code">("preview");
    const [deviceSize, setDeviceSize] = useState<"full" | "desktop" | "tablet" | "mobile">("full");
    const deviceWidths: Record<string, string> = { full: "100%", desktop: "1280px", tablet: "768px", mobile: "375px" };
    const [isModifying, setIsModifying] = useState(false);
    const [seoAuditData, setSeoAuditData] = useState<any>(null);
    const [abortController, setAbortController] = useState<AbortController | null>(null);

    // Agent suggestion state
    const [suggestedAgent, setSuggestedAgent] = useState<string | null>(null);

    // Agentic States
    const [assistStep, setAssistStep] = useState<"idle" | "plan" | "generating" | "preview">("idle");
    const [aiPlan, setAiPlan] = useState<any>(null);
    const [isAuthenticatingQwen, setIsAuthenticatingQwen] = useState(false);
    const [qwenAuthError, setQwenAuthError] = useState<string | null>(null);

    const [isPushingToGithub, setIsPushingToGithub] = useState(false);
    const [showGithubDialog, setShowGithubDialog] = useState(false);
    const [githubRepoName, setGithubRepoName] = useState("my-ai-artifact");
    const [tempGithubToken, setTempGithubToken] = useState(githubToken || "");

    // Check if Qwen is authenticated
    const isQwenAuthed = modelAdapter.hasQwenAuth();

    // Sync local state when tab changes - FULL ISOLATION
    useEffect(() => {
        // Explicitly reset ALL canvas-related state based on the tab's data
        const tabPreview = activeTab?.previewData || null;
        const tabShowCanvas = activeTab?.showCanvas === true; // Strict check

        setCurrentAgent(activeTab?.currentAgent || "general");
        setPreviewData(tabPreview);
        setShowCanvas(tabShowCanvas);
        setViewMode("preview");
        setAssistStep("idle");
        setAiPlan(null);
        setInput("");
        setIsProcessing(false);
    }, [activeTabId]);

    // CRITICAL: Use local previewData during streaming, sync from tab otherwise
    // This ensures live updates during streaming AND proper isolation when switching tabs
    const currentPreviewData = isProcessing ? previewData : (activeTab?.previewData || previewData);
    const currentShowCanvas = isProcessing ? showCanvas : (activeTab?.showCanvas === true || showCanvas);

    const [status, setStatus] = useState<string | null>(null);

    const scrollRef = useRef<HTMLDivElement>(null);
    const isPreviewRenderable = (preview?: PreviewData | null) => {
        if (!preview) return false;

        // Detect and block backend code from rendering in iframe
        const lowerData = preview.data.toLowerCase();
        const isBackend =
            lowerData.includes("require('express')") ||
            lowerData.includes("import express") ||
            lowerData.includes("app.listen(") ||
            lowerData.includes("mongoose.connect") ||
            lowerData.includes("process.env.") ||
            /module\.exports/i.test(preview.data);

        // Client-side detection
        const isUI = ["web", "app", "design", "html", "ui", "leads"].includes(preview.type);
        const hasTags = /<[a-z][\s\S]*>/i.test(preview.data);

        return (isUI || hasTags || preview.language === "html") && !isBackend;
    };
    const canRenderPreview = isPreviewRenderable(previewData);

    // Auto-scroll logic
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTo({
                top: scrollRef.current.scrollHeight,
                behavior: 'smooth'
            });
        }
    }, [aiAssistHistory, isProcessing]);

    useEffect(() => {
        if (previewData?.data) {
            // Always default to preview mode - the LiveCanvas will render any content
            setViewMode("preview");
        }
    }, [previewData?.data]);

    // Load available models
    useEffect(() => {
        const loadModels = async () => {
            const response = await modelAdapter.listModels(selectedProvider);
            if (response.success && response.data) {
                const models = response.data[selectedProvider] || [];
                setAvailableModels(models);
                if (models.length > 0 && !selectedModels[selectedProvider]) {
                    setSelectedModel(selectedProvider, models[0]);
                }
            }
        };
        loadModels();
    }, [selectedProvider, selectedModels, setSelectedModel]);

    const handleSendMessage = async (e?: React.FormEvent, forcedPrompt?: string, isApproval?: boolean) => {
        if (e) e.preventDefault();
        const finalInput = forcedPrompt || input;
        if (!finalInput.trim() || isProcessing) return;

        // CRITICAL: Capture the tab ID at the start of this request
        const requestTabId = activeTabId;
        if (!requestTabId) return;

        const controller = new AbortController();
        setAbortController(controller);

        // UI Update for user message
        if (!forcedPrompt) {
            const userMsg: AIAssistMessage = {
                role: "user",
                content: finalInput,
                timestamp: new Date(),
            };
            const newHistory = [...aiAssistHistory, userMsg];
            updateTabById(requestTabId, { history: newHistory });
            setInput("");
        }

        // Plan-first workflow only applies to the "code" agent (software architect)
        // SEO, content, smm, design, web, app agents go straight to preview
        const isCodeAgent = currentAgent === "code";
        const wasIdle = !isApproval && isCodeAgent && (assistStep === "idle" || assistStep === "plan");
        // Detect if user is modifying an existing visual artifact (not text-only agents like SEO/content)
        const isVisualAgent = currentAgent === "code" || currentAgent === "web" || currentAgent === "app" || currentAgent === "design" || currentAgent === "general" || currentAgent === "leads";
        if (assistStep === "preview" && isVisualAgent) setIsModifying(true);
        setIsProcessing(true);
        if (assistStep === "idle" && isCodeAgent) setAssistStep("plan");

        const assistantMsg: AIAssistMessage = {
            role: "assistant",
            content: "",
            agent: currentAgent,
            timestamp: new Date()
        };

        // Update history in the REQUEST's tab (not current active tab)
        const startingHistory = [...aiAssistHistory, { role: "user" as const, content: finalInput, timestamp: new Date() }];
        const updatedHistory = [...startingHistory, assistantMsg];
        updateTabById(requestTabId, { history: updatedHistory });

        try {
            let accumulated = "";
            let lastParsedPreview: PreviewData | null = null;

            // Format history for context
            const formattedHistory = aiAssistHistory.map(m => {
                if (m.role === "assistant") {
                    const { chatDisplay, preview } = parseStreamingContent(m.content, m.agent || "general");
                    let contextContent = chatDisplay;
                    if (preview && preview.data) {
                        contextContent += `\n\n--- CURRENT ARTIFACT (Surgical Context) ---\nType: ${preview.type}\nLanguage: ${preview.language}\n\`\`\`${preview.language || preview.type}\n${preview.data}\n\`\`\``;
                    }
                    return { ...m, content: contextContent };
                }
                return m;
            });

            // Web search grounding: enrich prompt with search results if enabled
            let enrichedInput = finalInput;
            if (webSearchEnabled) {
                setStatus("Searching the web...");
                try {
                    const searchRes = await fetch("/api/search?q=" + encodeURIComponent(finalInput.split("\n")[0].substring(0, 200)));
                    if (searchRes.ok) {
                        const searchData = await searchRes.json();
                        if (searchData.results && searchData.results.length > 0) {
                            const searchContext = searchData.results.slice(0, 5).map((r: { title: string; url: string; snippet: string }, i: number) =>
                                `${i + 1}. **${r.title}** (${r.url}) - ${r.snippet}`
                            ).join("\n");
                            enrichedInput = `[WEB SEARCH CONTEXT - Top 5 relevant results]\n${searchContext}\n\n---\nUsing the above search results as reference context, answer the user query. Cite sources when relevant.\n\nUser query: ${finalInput}`;
                        }
                    }
                } catch (e) {
                    console.warn("Web search failed:", e);
                }
                setStatus(null);
            }

            // SEO mode: auto-fetch URLs from user input for comprehensive live auditing
            if (currentAgent === "seo") {
                const urlMatches = [...finalInput.matchAll(/https?:\/\/[^\s<>"')\]]+/gi)].map(m => m[0]);
                const uniqueUrls = [...new Set(urlMatches)].slice(0, 2);
                if (uniqueUrls.length > 0) {
                    setStatus("Auditing website" + (uniqueUrls.length > 1 ? "s" : "") + "...");
                    try {
                        for (const url of uniqueUrls) {
                            const auditRes = await fetch("/api/fetch-url?url=" + encodeURIComponent(url));
                            if (auditRes.ok) {
                                const d = await auditRes.json();
                                setSeoAuditData(d);
                                enrichedInput += "\n\n[COMPREHENSIVE SEO AUDIT - " + url + "]\n";
                                enrichedInput += "== OVERALL SCORE: " + (d.scores?.overall || "?") + "/100 ==\n";
                                enrichedInput += "Technical: " + (d.scores?.technical || "?") + " | Content: " + (d.scores?.content || "?") + " | Performance: " + (d.scores?.performance || "?") + " | Social: " + (d.scores?.social || "?") + "\n\n";
                                enrichedInput += "== META TAGS ==\n";
                                enrichedInput += "Title: " + (d.title || "MISSING") + " (" + (d.titleLength || 0) + " chars) [" + (d.titleStatus || "?") + "]\n";
                                enrichedInput += "Description: " + (d.metaDescription || "MISSING") + " (" + (d.descLength || 0) + " chars) [" + (d.descStatus || "?") + "]\n";
                                enrichedInput += "Keywords: " + (d.metaKeywords || "None") + "\n";
                                enrichedInput += "Viewport: " + (d.viewport || "MISSING") + " | Charset: " + (d.charset || "None") + "\n";
                                enrichedInput += "Canonical: " + (d.canonical || "None") + (d.hasCanonicalMismatch ? " [MISMATCH!]" : "") + "\n";
                                enrichedInput += "Robots: " + (d.robotsDirectives || "None") + "\n\n";
                                enrichedInput += "== OPEN GRAPH & SOCIAL ==\n";
                                enrichedInput += "OG Title: " + (d.openGraph?.title || "None") + " | OG Desc: " + (d.openGraph?.description || "None") + " | OG Image: " + (d.openGraph?.image || "None") + "\n";
                                enrichedInput += "Twitter Card: " + (d.twitterCard?.card || "None") + "\n\n";
                                enrichedInput += "== HEADINGS ==\n";
                                enrichedInput += "H1 count: " + d.h1Count + " (should be 1) | H2: " + d.h2Count + " | H3: " + d.h3Count + " [" + (d.headingStatus || "?") + "]\n";
                                if (d.headings && d.headings.length > 0) {
                                    for (const h of d.headings.slice(0, 15)) enrichedInput += "  H" + h.level + ": " + h.text + "\n";
                                }
                                enrichedInput += "\n== LINKS ==\n";
                                const lnks = d.links || {};
                                enrichedInput += "Total: " + (lnks.total || 0) + " | Internal: " + (lnks.internal || 0) + " | External: " + (lnks.external || 0) + " | Nofollow: " + (lnks.nofollow || 0) + "\n";
                                if (lnks.sampleExternal && lnks.sampleExternal.length > 0) {
                                    enrichedInput += "Sample external: " + lnks.sampleExternal.slice(0, 10).map((l: { href: string }) => l.href).join(", ") + "\n";
                                }
                                enrichedInput += "\n== IMAGES ==\n";
                                const imgs = d.images || {};
                                enrichedInput += "Total: " + (imgs.total || 0) + " | With alt: " + (imgs.withAlt || 0) + " | Without alt: " + (imgs.withoutAlt || 0) + " | Lazy loaded: " + (imgs.lazyLoaded || 0) + "\n";
                                enrichedInput += "Alt text coverage: " + (imgs.altCoverage || 0) + "%\n";
                                if (imgs.sampleWithoutAlt && imgs.sampleWithoutAlt.length > 0) {
                                    enrichedInput += "Missing alt: " + imgs.sampleWithoutAlt.slice(0, 5).join(", ") + "\n";
                                }
                                enrichedInput += "\n== CONTENT ==\n";
                                const cnt = d.content || {};
                                enrichedInput += "Words: " + (cnt.wordCount || 0) + " | Sentences: " + (cnt.sentenceCount || 0) + " | Paragraphs: " + (cnt.paragraphCount || 0) + " | Avg words/sentence: " + (cnt.avgWordsPerSentence || 0) + "\n\n";
                                enrichedInput += "== STRUCTURED DATA ==\n";
                                enrichedInput += "JSON-LD: " + (d.structuredData?.hasJsonLd ? "Yes" : "No") + " | Microdata: " + (d.structuredData?.hasMicrodata ? "Yes" : "No") + "\n";
                                const foundTypes = (d.structuredData?.types || []).filter((t: { found: boolean }) => t.found).map((t: { type: string }) => t.type);
                                enrichedInput += "Schema types found: " + (foundTypes.length > 0 ? foundTypes.join(", ") : "None") + "\n\n";
                                enrichedInput += "== PERFORMANCE SIGNALS ==\n";
                                const perf = d.performance || {};
                                enrichedInput += "Server: " + (d.server || "Unknown") + " | Response time: " + d.responseTime + "ms | HTML size: " + d.htmlSize + " bytes\n";
                                enrichedInput += "External scripts: " + (perf.externalScripts || 0) + " | External stylesheets: " + (perf.externalStylesheets || 0) + " | Inline styles: " + (perf.inlineStyles || 0) + "\n";
                                enrichedInput += "Preconnect: " + (perf.hasPreconnect ? "Yes" : "No") + " | Preload: " + (perf.hasPreload ? "Yes" : "No") + " | DNS prefetch: " + (perf.hasDnsPrefetch ? "Yes" : "No") + "\n";
                                enrichedInput += "Async scripts: " + (perf.usesAsyncScripts ? "Yes" : "No") + " | Defer scripts: " + (perf.usesDeferScripts ? "Yes" : "No") + "\n\n";
                                enrichedInput += "== ACCESSIBILITY ==\n";
                                const acc = d.accessibility || {};
                                enrichedInput += "Lang attr: " + (acc.hasLangAttr ? "Yes" : "No") + " | ARIA labels: " + (acc.hasAriaLabels ? "Yes" : "No") + " | First image alt: " + (acc.hasAltOnFirstImage ? "Yes" : "No") + "\n";
                                if (d.hreflang && d.hreflang.length > 0) {
                                    enrichedInput += "\n== HREFLANG ==\n" + d.hreflang.map((h: { lang: string; href: string }) => h.lang + " -> " + h.href).join("\n") + "\n";
                                }
                                enrichedInput += "\n== ISSUES FOUND ==\n";
                                if (d.issues && d.issues.length > 0) {
                                    for (const issue of d.issues) {
                                        enrichedInput += "[" + issue.severity.toUpperCase() + "] " + issue.category + ": " + issue.message + "\n";
                                    }
                                } else {
                                    enrichedInput += "No issues detected.\n";
                                }
                                enrichedInput += "[/COMPREHENSIVE SEO AUDIT]\n";
                            }
                        }
                    } catch (e) { console.warn("Website audit failed:", e); }
                    setStatus(null);
                }

                // If no URL found and web search not enabled, auto-enable web search for SEO
                if (uniqueUrls.length === 0 && !webSearchEnabled) {
                    try {
                        setStatus("Searching for SEO context...");
                        const searchRes = await fetch("/api/search?q=" + encodeURIComponent(finalInput.split("\n")[0].substring(0, 200)));
                        if (searchRes.ok) {
                            const searchData = await searchRes.json();
                            if (searchData.results && searchData.results.length > 0) {
                                const searchContext = searchData.results.slice(0, 5).map((r: { title: string; url: string; snippet: string }, i: number) =>
                                    (i + 1) + ". **" + r.title + "** (" + r.url + ") - " + r.snippet
                                ).join("\n");
                                enrichedInput = "[WEB SEARCH CONTEXT - Top 5 relevant results]\n" + searchContext + "\n\n---\nUsing the above search results as reference context, answer the user query. Cite sources when relevant.\n\nUser query: " + finalInput;
                            }
                        }
                    } catch (e) { console.warn("SEO web search failed:", e); }
                    setStatus(null);
                }
            }

            // Leads mode: auto-search for leads
            if (currentAgent === "leads" && !webSearchEnabled) {
                try {
                    setStatus("Finding leads...");
                    const searchRes = await fetch("/api/search?q=" + encodeURIComponent(finalInput.split("\n")[0].substring(0, 200)));
                    if (searchRes.ok) {
                        const searchData = await searchRes.json();
                        if (searchData.results && searchData.results.length > 0) {
                            const searchContext = searchData.results.slice(0, 5).map((r: { title: string; url: string; snippet: string }, i: number) =>
                                (i + 1) + ". **" + r.title + "** (" + r.url + ") - " + r.snippet
                            ).join("\n");
                            enrichedInput = "[WEB SEARCH CONTEXT - Use these results to find leads]\n" + searchContext + "\n\n---\nExtract leads/prospects from the above results. Search for more leads using [WEB_SEARCH:query] with different angles. Then output results as a [PREVIEW:leads:html] table.\n\nUser request: " + finalInput;
                        }
                    }
                } catch (e) { console.warn("Leads web search failed:", e); }
                setStatus(null);
            }

                        const response = await modelAdapter.generateAIAssistStream(
                {
                    messages: [...formattedHistory, { role: "user" as const, content: enrichedInput, timestamp: new Date() }],
                    currentAgent,
                    onChunk: (chunk) => {
                        accumulated += chunk;
                        const { chatDisplay, preview, agent, status: streamStatus, suggestedAgent: suggested } = parseStreamingContent(accumulated, currentAgent);

                        if (streamStatus) setStatus(streamStatus);

                        // Update suggested agent state
                        if (suggested && suggested !== currentAgent) {
                            setSuggestedAgent(suggested);
                        } else {
                            setSuggestedAgent(null);
                        }

                        // Only update local state if we're still on the same tab
                        if (activeTabId === requestTabId) {
                            if (preview && JSON.stringify(preview) !== JSON.stringify(lastParsedPreview)) {
                                setPreviewData(preview);
                                lastParsedPreview = preview;
                                // Only show canvas if NOT in initial plan phase
                                if (!wasIdle) {
                                    setShowCanvas(true);
                                    if (isPreviewRenderable(preview)) setViewMode("preview");
                                }
                            }

                            if (agent !== currentAgent) {
                                setCurrentAgent(agent);
                            }
                        }

                        // Always update the REQUEST's tab (by ID), not the active tab
                        const lastMsg = {
                            role: "assistant" as const,
                            content: accumulated,
                            agent,
                            preview: preview ? { type: preview.type, data: preview.data, language: preview.language } : undefined,
                            timestamp: new Date()
                        };

                        updateTabById(requestTabId, {
                            history: [...updatedHistory.slice(0, -1), lastMsg],
                            previewData: preview || undefined,
                            currentAgent: agent,
                            showCanvas: !!preview && !wasIdle
                        });
                    },
                    signal: controller.signal
                },
                selectedProvider,
                selectedModels[selectedProvider]
            );

            if (!response.success) throw new Error(response.error);

            // Post-stream routing
            if (wasIdle) {
                // Code agent: show plan card for approval
                setAssistStep("plan");
                const { plan: parsedPlan } = parsePlanFromResponse(accumulated);
                if (parsedPlan) {
                    setAiPlan(parsedPlan);
                } else {
                    setAiPlan({ rawText: accumulated, architecture: "", techStack: [], files: [], steps: [] });
                }
            } else if ((lastParsedPreview as PreviewData | null)?.data) {
                // Non-code agents or approved code: show the generated preview directly
                setAssistStep("preview");
                setShowCanvas(true);
                if (isPreviewRenderable(lastParsedPreview)) setViewMode("preview");
            } else if (!isCodeAgent && !wasIdle) {
                // Non-code agent follow-up without new preview:
                // Keep existing canvas if we had one, otherwise go idle
                if (previewData?.data) {
                    setAssistStep("preview");
                } else {
                    setAssistStep("idle");
                }
            } else {
                setAssistStep("idle");
            }

        } catch (error) {
            console.error("Assist error:", error);
            const rawMessage = error instanceof Error ? error.message : "Vibe Architect failed";
            let message = rawMessage;
            if (rawMessage.includes("429") || rawMessage.includes("insufficient_quota") || rawMessage.includes("Free allocated quota exceeded") || rawMessage.includes("rate_limit")) {
                message = "API quota exceeded or rate limited. Please switch to a different AI provider in Settings, or wait a few minutes and try again.";
            }
            const errorMsg: AIAssistMessage = { role: "assistant", content: message, timestamp: new Date() };
            updateTabById(requestTabId, { history: [...aiAssistHistory, errorMsg] });
        } finally {
            setIsProcessing(false);
            setIsModifying(false);
            setAbortController(null);
            setStatus(null);
        }
    };

    const approveAndGenerate = () => {
        setAssistStep("generating");
        handleSendMessage(undefined, "Approved. Please generate the code according to the plan.", true);
    };

    const reviewCode = () => {
        if (!previewData?.data) return;
        setAssistStep("generating");
        const reviewPrompt = "Please review this generated code for bugs, security issues, performance problems, and best practices. Provide specific improvements:" + "\n" + "\n" + "```" + (previewData.language || "code") + "\n" + previewData.data + "\n" + "```";
    };

    const stopGeneration = () => {
        if (abortController) {
            abortController.abort();
            setAbortController(null);
            setIsProcessing(false);
        }
    };
    const exportSeoReport = (format: "html" | "pdf") => {
        if (!seoAuditData) return;
        downloadSeoReport(seoAuditData, format);
    };

    const exportLeadsReport = (format: "html" | "csv") => {
        const htmlContent = previewData?.data;
        if (!htmlContent) return;
        if (format === "html") {
            const blob = new Blob([htmlContent], { type: "text/html" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "leads-report.html";
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        } else {
            // Extract table rows from HTML and convert to CSV
            const parser = new DOMParser();
            const doc = parser.parseFromString(htmlContent, "text/html");
            const rows = doc.querySelectorAll("tbody tr");
            if (rows.length === 0) return;
            let csv = "Name,Platform,Followers,Region,Bio,Link\n";
            rows.forEach((row) => {
                const cells = row.querySelectorAll("td");
                if (cells.length >= 7) {
                    const name = cells[1]?.textContent?.trim().replace(/,/g, ";") || "";
                    const platform = cells[2]?.textContent?.trim() || "";
                    const followers = cells[3]?.textContent?.trim() || "";
                    const region = cells[4]?.textContent?.trim().replace(/,/g, ";") || "";
                    const bio = cells[5]?.textContent?.trim().replace(/,/g, ";") || "";
                    const link = cells[6]?.querySelector("a")?.href || "";
                    csv += `"${name}","${platform}","${followers}","${region}","${bio}","${link}"\n`;
                }
            });
            const blob = new Blob([csv], { type: "text/csv" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "leads-report.csv";
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }
    };


    const clearHistory = () => {
        updateActiveTab({
            history: [],
            previewData: null,
            currentAgent: "general",
            showCanvas: false
        });
        setPreviewData(null);
        setShowCanvas(false);
        setAssistStep("idle");
        setAiPlan(null);
    };

    const handleQwenAuth = async () => {
        setIsAuthenticatingQwen(true);
        setQwenAuthError(null);
        try {
            await modelAdapter.startQwenOAuth();
            // Force re-render to update auth state
            window.location.reload();
        } catch (err) {
            setQwenAuthError(err instanceof Error ? err.message : "Failed to authenticate with Qwen");
        } finally {
            setIsAuthenticatingQwen(false);
        }
    };

    const handleDownloadZip = () => {
        if (!previewData) return;
        downloadArtifactAsZip(previewData.data, previewData.type, previewData.language);
    };

    const handlePushToGithub = async () => {
        if (!previewData || !tempGithubToken || !githubRepoName) return;
        setIsPushingToGithub(true);
        try {
            setGithubToken(tempGithubToken);
            const extension = previewData.language === "html" || previewData.type === "web" || previewData.type === "app" ? "html" : (previewData.language === "typescript" || previewData.language === "tsx" ? "tsx" : "txt");
            const files = [
                { path: `index.${extension}`, content: previewData.data },
                { path: "README.md", content: `# Generated by PromptArch\n\nType: ${previewData.type}\nGenerated: ${new Date().toLocaleString()}` }
            ];
            const result = await pushToGithub(tempGithubToken, githubRepoName, files);
            alert(`${t.successPush}\nURL: ${result.url}`);
            setShowGithubDialog(false);
        } catch (err) {
            alert(`${t.errorPush}: ${err instanceof Error ? err.message : "Unknown error"}`);
        } finally {
            setIsPushingToGithub(false);
        }
    };

    return (
        <div className="ai-assist h-[calc(100vh-140px)] flex flex-col lg:flex-row gap-4 lg:gap-8 overflow-hidden animate-in fade-in duration-700">
            {/* --- Chat Panel --- */}
            <div className={cn(
                "flex flex-col h-full transition-all duration-700 cubic-bezier(0.4, 0, 0.2, 1)",
                (currentShowCanvas && currentPreviewData) ? "w-full lg:w-2/5 lg:min-w-[400px]" : "w-full max-w-4xl mx-auto"
            )}>
                <Card className="flex-1 flex flex-col border border-blue-100/60 dark:border-blue-950/60 shadow-[0_18px_50px_rgba(15,23,42,0.15)] bg-[#f8f5ef]/80 dark:bg-[#0b1414]/80 backdrop-blur-2xl rounded-[2rem] overflow-hidden">
                    {/* Header */}
                    <div className="px-6 py-5 border-b border-blue-100/60 dark:border-blue-950/40 flex items-center justify-between shrink-0 bg-white/60 dark:bg-[#0b1414]/60 backdrop-blur-md">
                        <div className="flex items-center gap-4">
                            <div className="relative">
                                <div className="p-2.5 bg-gradient-to-tr from-blue-500 to-teal-600 rounded-2xl text-white shadow-lg shadow-blue-500/20">
                                    <MessageSquare className="h-5 w-5" />
                                </div>
                                <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-amber-400 border-2 border-white dark:border-[#0b1414] animate-pulse" />
                            </div>
                            <div>
                                <h2 className="text-xl font-black text-slate-900 dark:text-blue-50 tracking-tight">{t.title}</h2>
                                <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-blue-700/70 dark:text-blue-200/70">
                                    {t.agentLabel} {t.agents[currentAgent as keyof typeof t.agents] || currentAgent}
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-col items-end gap-2">
                            <div className="flex items-center gap-1.5 p-1 bg-blue-50/50 dark:bg-blue-900/20 rounded-xl border border-blue-100/50 dark:border-blue-900/50">
                                {(["qwen", "ollama", "zai", "openrouter"] as const).map((provider) => (
                                    <button
                                        key={provider}
                                        onClick={() => setSelectedProvider(provider)}
                                        className={cn(
                                            "px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all",
                                            selectedProvider === provider
                                                ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                                                : "text-slate-400 hover:text-blue-500 hover:bg-blue-50 dark:text-blue-200/40 dark:hover:text-blue-200"
                                        )}
                                    >
                                        {(provider === "qwen" ? "Qwen" : provider === "ollama" ? "Ollama" : provider === "openrouter" ? "OpenRouter" : "Z.AI")}
                                    </button>
                                ))}
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-[9px] font-black uppercase tracking-widest text-slate-400/70">{common.model}:</span>
                                <select
                                    value={selectedModels[selectedProvider]}
                                    onChange={(e) => setSelectedModel(selectedProvider, e.target.value)}
                                    className="text-[10px] font-bold h-8 px-2 rounded-lg border border-blue-100 dark:border-blue-900 bg-white/80 dark:bg-[#0b1414]/80 focus:ring-2 focus:ring-blue-400/30 transition-all outline-none min-w-[120px] text-slate-900 dark:text-white"
                                >
                                    {availableModels.map(m => <option key={m} value={m} className="bg-[#0b1414] text-white">{m}</option>)}
                                </select>
                                <button
                                    onClick={() => setWebSearchEnabled(prev => !prev)}
                                    className={`flex items-center gap-1 h-8 px-2 rounded-lg text-[10px] font-bold transition-all border ${
                                        webSearchEnabled
                                            ? "bg-amber-500/20 border-amber-500/40 text-amber-300"
                                            : "bg-transparent border-transparent text-slate-400/70 hover:text-slate-300 hover:bg-slate-500/10"
                                    }`}
                                >
                                    <Search className="h-3.5 w-3.5" /> {webSearchEnabled ? "ON" : "Search"}
                                </button>
                                <div className="flex items-center gap-1 ml-1 border-l border-blue-100 dark:border-blue-900 pl-2">
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => setShowCanvas((prev) => !prev)}
                                        className="h-8 w-8 text-blue-700 hover:text-blue-950 hover:bg-blue-100 dark:text-blue-200 dark:hover:text-white dark:hover:bg-blue-900/40 rounded-lg transition-colors"
                                        disabled={!previewData}
                                    >
                                        <LayoutPanelLeft className="h-3.5 w-3.5" />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={clearHistory}
                                        className="h-8 w-8 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg transition-colors"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Tab Bar */}
                    <div className="flex items-center gap-1 px-4 py-2 bg-slate-800/20 border-b border-white/5 backdrop-blur-md overflow-x-auto no-scrollbar">
                        {aiAssistTabs.map(tab => (
                            <div
                                key={tab.id}
                                onClick={() => setActiveTabId(tab.id)}
                                className={cn(
                                    "flex items-center gap-2 px-3 py-1.5 rounded-xl cursor-pointer transition-all duration-300 whitespace-nowrap group",
                                    activeTabId === tab.id
                                        ? "bg-blue-500/20 text-blue-400 border border-blue-500/30"
                                        : "hover:bg-white/5 text-slate-500 opacity-70 hover:opacity-100"
                                )}
                            >
                                <MessageSquare className="h-3 w-3" />
                                <span className="text-[10px] font-black uppercase tracking-wider">
                                    {tab.title === "New Chat"
                                        ? t.chatTitle
                                        : tab.title.startsWith("Chat ")
                                            ? `${t.chatPrefix} ${tab.title.split(" ")[1]}`
                                            : tab.title}
                                </span>
                                {aiAssistTabs.length > 1 && (
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            removeAIAssistTab(tab.id);
                                        }}
                                        className="ml-1 opacity-0 group-hover:opacity-100 hover:text-red-400 transition-opacity"
                                    >
                                        <X className="h-2.5 w-2.5" />
                                    </button>
                                )}
                            </div>
                        ))}
                        <button
                            onClick={() => addAIAssistTab()}
                            className="p-1.5 rounded-xl hover:bg-white/10 text-slate-400 hover:text-white transition-all ml-1"
                            title={t.newChat}
                        >
                            <Plus className="h-3 w-3" />
                        </button>
                    </div>


                    {/* Agent Selector */}
                    <div className="px-6 pt-6">
                        <div className="flex flex-wrap gap-2 pb-4">
                            {[
                                { label: t.agents.general, agent: "general", icon: <Orbit className="h-3.5 w-3.5" /> },
                                { label: t.agents.code, agent: "code", icon: <Code2 className="h-3.5 w-3.5" /> },
                                { label: t.agents.design, agent: "design", icon: <Palette className="h-3.5 w-3.5" /> },
                                { label: t.agents.seo, agent: "seo", icon: <Search className="h-3.5 w-3.5" /> },
                                { label: t.agents.web, agent: "web", icon: <LayoutPanelLeft className="h-3.5 w-3.5" /> },
                                { label: t.agents.app, agent: "app", icon: <Play className="h-3.5 w-3.5" /> },
                                { label: t.agents.leads, agent: "leads", icon: <Users className="h-3.5 w-3.5" /> },
                            ].map(({ label, agent, icon }) => (
                                <button
                                    key={agent}
                                    onClick={() => {
                                        setCurrentAgent(agent);
                                        updateActiveTab({ currentAgent: agent });
                                        setSuggestedAgent(null); // Clear suggestion on manual switch
                                    }}
                                    className={cn(
                                        "flex items-center gap-2 px-3 py-2 rounded-full text-[11px] font-black uppercase tracking-widest border transition-all",
                                        currentAgent === agent
                                            ? "bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-600/30"
                                            : "bg-white/70 text-blue-700 border-blue-100 hover:border-blue-300 dark:bg-[#0f1a1a] dark:text-blue-200 dark:border-blue-900"
                                    )}
                                >
                                    {icon}
                                    {label}
                                </button>
                            ))}
                        </div>

                        {/* Agent Suggestion Banner */}
                        {suggestedAgent && suggestedAgent !== currentAgent && (
                            <div className="p-3 rounded-xl bg-gradient-to-r from-blue-500/10 to-indigo-500/10 border border-blue-500/30 animate-in slide-in-from-top-2 duration-300">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-blue-500/20 rounded-lg">
                                        <Orbit className="h-4 w-4 text-blue-500" />
                                    </div>
                                    <div className="flex-1">
                                        <p className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                                            The {t.agents[suggestedAgent as keyof typeof t.agents] || suggestedAgent} agent might be better suited for this task
                                        </p>
                                    </div>
                                    <Button
                                        onClick={() => {
                                            setCurrentAgent(suggestedAgent);
                                            updateActiveTab({ currentAgent: suggestedAgent });
                                            setSuggestedAgent(null);
                                        }}
                                        className="h-7 text-[10px] font-bold uppercase tracking-wider bg-blue-600 hover:bg-blue-500 text-white px-3 rounded-lg"
                                    >
                                        Switch
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setSuggestedAgent(null)}
                                        className="h-7 w-7 p-0 text-blue-600 hover:text-blue-800 hover:bg-blue-100 dark:text-blue-400 dark:hover:text-blue-200 dark:hover:bg-blue-900/30 rounded-lg"
                                    >
                                        <X className="h-3 w-3" />
                                    </Button>
                                </div>
                            </div>
                        )}
                    </div>
                    <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-6 space-y-8 scrollbar-thin scrollbar-thumb-blue-200/60 dark:scrollbar-thumb-blue-900">
                        {/* Qwen Auth Banner */}
                        {selectedProvider === "qwen" && !isQwenAuthed && (
                            <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 to-orange-500/10 border border-amber-500/30 mb-4 animate-in slide-in-from-top-2 duration-300">
                                <div className="flex items-center gap-4">
                                    <div className="p-2.5 bg-amber-500/20 rounded-xl">
                                        <Key className="h-5 w-5 text-amber-500" />
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="text-sm font-black text-amber-600 dark:text-amber-400">Qwen Authentication Required</h4>
                                        <p className="text-xs text-amber-700/70 dark:text-amber-300/70 mt-0.5">Sign in with Qwen to use Vibe Architect with this provider</p>
                                        {qwenAuthError && (
                                            <p className="text-xs text-red-500 mt-1">{qwenAuthError}</p>
                                        )}
                                    </div>
                                    <Button
                                        onClick={handleQwenAuth}
                                        disabled={isAuthenticatingQwen}
                                        className="bg-amber-500 hover:bg-amber-600 text-white font-black text-xs uppercase tracking-wider px-4 py-2 rounded-xl shadow-lg shadow-amber-500/20"
                                    >
                                        {isAuthenticatingQwen ? "Authenticating..." : "Sign in with Qwen"}
                                    </Button>
                                </div>
                            </div>
                        )}

                        {aiAssistHistory.length === 0 && currentAgent === "leads" && (
                            <div className="h-full flex flex-col items-center justify-center text-center py-12 animate-in zoom-in-95 duration-500">
                                <div className="p-6 bg-emerald-500/10 rounded-full mb-6 relative">
                                    <Users className="h-16 w-16 text-emerald-400/60" />
                                    <div className="absolute inset-0 bg-emerald-500/10 blur-3xl rounded-full" />
                                </div>
                                <h3 className="text-2xl font-black text-slate-900 dark:text-emerald-50 mb-2 tracking-tighter">Leads Finder</h3>
                                <p className="max-w-md text-sm font-medium text-slate-500 dark:text-slate-400 leading-relaxed mb-6">
                                    Find influencers, prospects, and leads across social media platforms. Tell me who you are looking for and I will search the web for relevant leads.
                                </p>
                                <div className="max-w-sm w-full bg-[#0b1414]/60 dark:bg-slate-800/50 rounded-2xl p-5 border border-emerald-500/20 mb-6 text-left">
                                    <p className="text-[10px] font-black text-emerald-400 uppercase tracking-widest mb-3">To get started, answer these questions:</p>
                                    <div className="space-y-2 text-[13px] text-slate-400 dark:text-slate-300">
                                    <p>1. What <span className="text-emerald-300 font-bold">niche/industry</span> are you targeting? (e.g. forex, SaaS, fitness, crypto)</p>
                                    <p>2. Which <span className="text-emerald-300 font-bold">region or location</span>? (e.g. Singapore, UAE, Global, Latin America)</p>
                                    <p>3. What <span className="text-emerald-300 font-bold">platform</span> preference? (e.g. Instagram, Twitter/X, LinkedIn, YouTube, TikTok, or all)</p>
                                    <p>4. How many leads do you need? (default: 20+)</p>
                                    </div>
                                </div>
                                <div className="flex flex-wrap justify-center gap-2">
                                    {["Forex traders in Singapore", "SaaS founders in UAE", "Fitness influencers on Instagram", "Crypto YouTubers in Latin America", "Marketing agencies in Southeast Asia"].map((label: string) => (
                                        <div
                                            key={label}
                                            className="px-3 py-1.5 rounded-full cursor-pointer hover:bg-emerald-600 hover:text-white transition-all text-[10px] font-bold border border-black/20 text-black bg-white/90 shadow-sm"
                                            onClick={() => setInput(label)}
                                        >
                                            {label}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}



                        {aiAssistHistory.length === 0 && currentAgent !== "leads" && (
                            <div className="h-full flex flex-col items-center justify-center text-center py-20 animate-in zoom-in-95 duration-500">
                                <div className="p-8 bg-blue-500/5 dark:bg-blue-500/10 rounded-full mb-8 relative">
                                    <Ghost className="h-20 w-20 text-blue-400/40 animate-bounce duration-[3s]" />
                                    <div className="absolute inset-0 bg-blue-500/10 blur-3xl rounded-full" />
                                </div>
                                <h3 className="text-3xl font-black text-slate-900 dark:text-blue-50 mb-3 tracking-tighter">{t.studioTitle}</h3>
                                <p className="max-w-xs text-sm font-medium text-slate-600 dark:text-blue-100/70 leading-relaxed">
                                    {t.studioDesc}
                                </p>
                                <div className="mt-10 flex flex-wrap justify-center gap-3">
                                    {t.suggestions.map((chip: any) => (
                                        <div
                                            key={chip.label}
                                            className="px-4 py-2 rounded-full cursor-pointer hover:bg-blue-600 hover:text-white transition-all text-[11px] font-black border-transparent shadow-sm"
                                            onClick={() => {
                                                setCurrentAgent(chip.agent);
                                                setInput(chip.label);
                                            }}
                                        >
                                            {chip.label}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {aiAssistHistory.map((msg, i) => (
                            <div key={i} className={cn(
                                "flex flex-col gap-3 group animate-in slide-in-from-bottom-4 duration-500",
                                msg.role === "user" ? "items-end" : "items-start"
                            )}>
                                <div className={cn(
                                    "max-w-[90%] p-5 rounded-3xl relative transition-all duration-300",
                                    msg.role === "user"
                                        ? "bg-gradient-to-br from-blue-600 to-teal-600 text-white rounded-tr-none shadow-[0_10px_24px_rgba(16,185,129,0.25)]"
                                        : "bg-white dark:bg-[#0f1a1a]/80 border border-blue-100/70 dark:border-blue-900/50 text-slate-700 dark:text-blue-50 rounded-tl-none shadow-sm backdrop-blur-xl"
                                )}>
                                    <div className="absolute top-0 right-0 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button onClick={() => navigator.clipboard.writeText(msg.content)} className="text-inherit opacity-40 hover:opacity-100">
                                            <Copy className="h-3 w-3" />
                                        </button>
                                    </div>

                                    <div className="prose prose-sm dark:prose-invert max-w-full overflow-hidden leading-relaxed font-medium">
                                        <ReactMarkdown
                                            remarkPlugins={[remarkGfm]}
                                            rehypePlugins={[rehypeHighlight]}
                                            components={{
                                                code({ node, className, children, ...props }: any) {
                                                    const match = /language-(\w+)/.exec(className || "");
                                                    const isInline = !match && !String(children).includes('\n');
                                                    return !isInline ? (
                                                        <div className="relative group/code w-full overflow-hidden">
                                                            <pre className={cn(
                                                                "p-4 rounded-xl bg-slate-950/50 border border-white/5 overflow-x-auto scrollbar-thin scrollbar-thumb-white/10",
                                                                className
                                                            )}>
                                                                <code className={cn("whitespace-pre", className)} {...props}>
                                                                    {children}
                                                                </code>
                                                            </pre>
                                                        </div>
                                                    ) : (
                                                        <code className={cn("bg-blue-500/10 dark:bg-blue-500/20 px-1.5 py-0.5 rounded text-blue-600 dark:text-blue-300", className)} {...props}>
                                                            {children}
                                                        </code>
                                                    );
                                                },
                                            }}

                                        >
                                            {parseStreamingContent(msg.content, msg.agent || "general").chatDisplay || (msg.role === "assistant" ? "..." : "")}
                                        </ReactMarkdown>
                                    </div>

                                    {/* Agentic Plan Review Card */}
                                    {msg.role === "assistant" && aiPlan && i === aiAssistHistory.length - 1 && assistStep === "plan" && (currentAgent === "code") && (
                                        <div className="mt-6 p-6 rounded-2xl bg-blue-500/5 border border-blue-500/20 backdrop-blur-sm animate-in zoom-in-95 duration-300">
                                            <h3 className="text-sm font-black text-blue-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                                                <LayoutPanelLeft className="h-4 w-4" /> {t.proposedPlan}
                                            </h3>
                                            <div className="space-y-4">
                                                <div>
                                                {aiPlan.rawText && (
                                                    <div className="mb-4 p-3 rounded-xl bg-slate-500/5 border border-slate-500/10 max-h-[200px] overflow-y-auto">
                                                        <p className="text-[11px] font-bold text-slate-500 uppercase mb-2">{t.planSummary}</p>
                                                        <p className="text-xs text-slate-400 leading-relaxed">{aiPlan.rawText}</p>
                                                    </div>
                                                )}
                                                    <p className="text-[11px] font-bold text-slate-500 uppercase mb-1">{t.architecture}</p>
                                                    <p className="text-xs text-slate-400">{aiPlan.architecture}</p>
                                                </div>
                                                <div className="grid grid-cols-2 gap-4">
                                                    <div>
                                                        <p className="text-[11px] font-bold text-slate-500 uppercase mb-1">{t.techStack}</p>
                                                        <div className="flex flex-wrap gap-1">
                                                            {aiPlan.techStack?.map((t_stack: string) => (
                                                                <Badge variant="outline" className="text-[9px] border-blue-500/30 text-blue-300 px-1.5 py-0">{t_stack}</Badge>
                                                            ))}
                                                        </div>
                                                    </div>
                                                    <div>
                                                        <p className="text-[11px] font-bold text-slate-500 uppercase mb-1">{t.files}</p>
                                                        <p className="text-[10px] text-slate-400">{t.filesPlanned(aiPlan.files?.length || 0)}</p>
                                                    </div>
                                                </div>
                                                <div className="grid grid-cols-2 gap-2 mt-4">
                                                    <Button
                                                        onClick={() => { setAiPlan(null); setAssistStep("idle"); setInput("Modify this plan: "); setTimeout(() => { const el = document.querySelector<HTMLInputElement>(`[data-ai-input]`); if (el) el.focus(); }, 100); }}
                                                        disabled={isProcessing}
                                                        variant="outline"
                                                        className="bg-slate-500/10 hover:bg-slate-500/20 border-slate-500/20 text-slate-300 font-black uppercase text-[9px] tracking-wider py-4 rounded-xl min-w-0"
                                                    >
                                                        <LayoutPanelLeft className="h-3.5 w-3.5 mr-1.5" /> {t.modifyPlan}
                                                    </Button>
                                                    <Button
                                                        onClick={approveAndGenerate}
                                                        disabled={isProcessing}
                                                        className="bg-blue-600 hover:bg-blue-500 text-white font-black uppercase text-[9px] tracking-wider py-4 rounded-xl shadow-lg shadow-blue-500/20 min-w-0"
                                                    >
                                                        {isProcessing ? t.startingEngine : t.startCoding}
                                                    </Button>
                                                </div>
                                                <Button
                                                    onClick={() => { setAiPlan(null); setAssistStep("idle"); }}
                                                    disabled={isProcessing}
                                                    variant="ghost"
                                                    className="w-full mt-2 text-slate-500 hover:text-slate-300 font-bold uppercase text-[9px] tracking-widest py-3 rounded-xl"
                                                >
                                                    {t.skipPlan}
                                                </Button>
                                            </div>
                                        </div>
                                    )}

                                    {msg.role === "assistant" && msg.preview && !(assistStep === "preview" && i === aiAssistHistory.length - 1 && !isProcessing) && (
                                        <Button
                                            size="sm"
                                            className="mt-5 w-full bg-blue-50 dark:bg-blue-900/30 border border-blue-200/60 dark:border-blue-800 text-blue-700 dark:text-blue-200 font-black uppercase tracking-[0.1em] text-[10px] rounded-2xl h-11 hover:scale-[1.02] active:scale-[0.98] transition-all"
                                            onClick={() => {
                                                const nextPreview = { ...msg.preview!, isStreaming: false };
                                                setPreviewData(nextPreview);
                                                setViewMode(isPreviewRenderable(nextPreview) ? "preview" : "code");
                                                setShowCanvas(true);
                                            }}
                                        >
                                            <Zap className="h-3.5 w-3.5 mr-2" /> {t.activateArtifact}
                                        </Button>
                                    )}

                                    {/* Post-coding action buttons */}
                                    {msg.role === "assistant" && assistStep === "preview" && i === aiAssistHistory.length - 1 && !isProcessing && (
                                        <>
                                        <div className="mt-4 grid grid-cols-3 gap-2 animate-in zoom-in-95 duration-300">
                                            <Button
                                                onClick={() => { setShowCanvas(true); setViewMode(isPreviewRenderable(previewData as PreviewData) ? "preview" : "code"); }}
                                                className="bg-blue-600 hover:bg-blue-500 text-white font-black uppercase text-[10px] tracking-widest py-4 rounded-xl shadow-lg shadow-blue-500/20"
                                            >
                                                <Zap className="h-3.5 w-3.5 mr-1" /> <span className="truncate">Preview</span>
                                            </Button>
                                            <Button
                                                onClick={reviewCode}
                                                disabled={!previewData?.data}
                                                variant="outline"
                                                className="bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/20 text-emerald-300 font-black uppercase text-[9px] tracking-wider py-4 rounded-xl min-w-0"
                                            >
                                                <ShieldCheck className="h-3.5 w-3.5 mr-1" /> <span className="truncate">Review</span>
                                            </Button>
                                            <Button
                                                onClick={() => { setAssistStep("idle"); setInput("Modify this: "); setTimeout(() => { const el = document.querySelector<HTMLInputElement>(`[data-ai-input]`); if (el) el.focus(); }, 100); }}
                                                variant="outline"
                                                className="bg-slate-500/10 hover:bg-slate-500/20 border-slate-500/20 text-slate-300 font-black uppercase text-[10px] tracking-widest py-4 rounded-xl"
                                            >
                                                <LayoutPanelLeft className="h-3.5 w-3.5 mr-1" /> <span className="truncate">Modify</span>
                                            </Button>
                                        </div>
                                        {currentAgent === "seo" && seoAuditData && (
                                            <div className="mt-2 flex gap-2 animate-in zoom-in-95 duration-300">
                                                <Button
                                                    onClick={() => exportSeoReport("html")}
                                                    variant="outline"
                                                    className="flex-1 bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/20 text-emerald-300 font-black uppercase text-[9px] tracking-wider py-3 rounded-xl min-w-0"
                                                >
                                                    <Download className="h-3.5 w-3.5 mr-1" /> <span className="truncate">Export HTML</span>
                                                </Button>
                                                <Button
                                                    onClick={() => exportSeoReport("pdf")}
                                                    variant="outline"
                                                    className="flex-1 bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/20 text-amber-300 font-black uppercase text-[9px] tracking-wider py-3 rounded-xl min-w-0"
                                                >
                                                    <FileText className="h-3.5 w-3.5 mr-1" /> <span className="truncate">Export PDF</span>
                                                </Button>
                                            </div>
                                        )}
                                        {currentAgent === "leads" && previewData?.data && (
                                            <div className="mt-2 flex gap-2 animate-in zoom-in-95 duration-300">
                                                <Button
                                                    onClick={() => exportLeadsReport("html")}
                                                    variant="outline"
                                                    className="flex-1 bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/20 text-emerald-300 font-black uppercase text-[9px] tracking-wider py-3 rounded-xl min-w-0"
                                                >
                                                    <Download className="h-3.5 w-3.5 mr-1" /> <span className="truncate">Export HTML</span>
                                                </Button>
                                                <Button
                                                    onClick={() => exportLeadsReport("csv")}
                                                    variant="outline"
                                                    className="flex-1 bg-blue-500/10 hover:bg-blue-500/20 border-blue-500/20 text-blue-300 font-black uppercase text-[9px] tracking-wider py-3 rounded-xl min-w-0"
                                                >
                                                    <FileText className="h-3.5 w-3.5 mr-1" /> <span className="truncate">Export CSV</span>
                                                </Button>
                                            </div>
                                        )}
                                        </>
                                    )}
                                        {/* Inline SEO Export - always visible in chat when SEO data exists */}
                                        {msg.role === "assistant" && msg.agent === "seo" && seoAuditData && (
                                            <div className="mt-3 flex gap-2 animate-in zoom-in-95 duration-300">
                                                <Button
                                                    onClick={() => exportSeoReport("html")}
                                                    variant="outline"
                                                    className="flex-1 bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/30 text-emerald-300 font-black uppercase text-[9px] tracking-wider py-2.5 rounded-xl min-w-0"
                                                >
                                                    <Download className="h-3 w-3 mr-1.5" /> <span className="truncate">Export HTML</span>
                                                </Button>
                                                <Button
                                                    onClick={() => exportSeoReport("pdf")}
                                                    variant="outline"
                                                    className="flex-1 bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/30 text-amber-300 font-black uppercase text-[9px] tracking-wider py-2.5 rounded-xl min-w-0"
                                                >
                                                    <FileText className="h-3 w-3 mr-1.5" /> <span className="truncate">Export PDF</span>
                                                </Button>
                                            </div>
                                        )}
                                        {/* Inline Leads Export - always visible in chat when leads data exists */}
                                        {msg.role === "assistant" && msg.agent === "leads" && msg.preview?.data && (
                                            <div className="mt-3 flex gap-2 animate-in zoom-in-95 duration-300">
                                                <Button
                                                    onClick={() => { setPreviewData(msg.preview as any); setTimeout(() => exportLeadsReport("html"), 100); }}
                                                    variant="outline"
                                                    className="flex-1 bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/30 text-emerald-300 font-black uppercase text-[9px] tracking-wider py-2.5 rounded-xl min-w-0"
                                                >
                                                    <Download className="h-3 w-3 mr-1.5" /> <span className="truncate">Export HTML</span>
                                                </Button>
                                                <Button
                                                    onClick={() => { setPreviewData(msg.preview as any); setTimeout(() => exportLeadsReport("csv"), 100); }}
                                                    variant="outline"
                                                    className="flex-1 bg-blue-500/10 hover:bg-blue-500/20 border-blue-500/30 text-blue-300 font-black uppercase text-[9px] tracking-wider py-2.5 rounded-xl min-w-0"
                                                >
                                                    <FileText className="h-3 w-3 mr-1.5" /> <span className="truncate">Export CSV</span>
                                                </Button>
                                            </div>
                                        )}
                                </div>

                                {msg.role === "assistant" && isProcessing && i === aiAssistHistory.length - 1 && status && (
                                    <div className="flex items-center gap-3 px-4 py-2 bg-blue-500/5 dark:bg-blue-500/10 border border-blue-500/20 rounded-2xl animate-in slide-in-from-left-2 duration-300">
                                        <div className="relative h-2 w-2">
                                            <div className="absolute inset-0 bg-blue-500 rounded-full animate-ping" />
                                            <div className="absolute inset-0 bg-blue-500 rounded-full" />
                                        </div>
                                        <span className="text-[10px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-[0.15em]">
                                            {status}
                                        </span>
                                    </div>
                                )}

                                <div className="flex items-center gap-2 px-2">
                                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-tighter">
                                        {msg.role === "assistant" ? `${t.agentLabel} ${t.agents[msg.agent as keyof typeof t.agents] || msg.agent || t.coreAgent}` : t.userLabel}
                                    </span>
                                </div>
                            </div>
                        ))}

                        {isProcessing && aiAssistHistory[aiAssistHistory.length - 1]?.role === "user" && (
                            <div className="flex flex-col items-start gap-3 animate-in fade-in duration-300">
                                <ThinkingIndicator />
                            </div>
                        )}
                    </div>

                    {/* Input Area */}
                    <div className="p-6 bg-white/70 dark:bg-[#0b1414]/60 border-t border-blue-100/60 dark:border-blue-950/40 shrink-0">
                        <form onSubmit={handleSendMessage} className="relative group">
                            <div className="absolute inset-0 bg-blue-500/5 rounded-[1.5rem] blur-xl group-focus-within:bg-blue-500/10 transition-all" />
                            <Input
                                data-ai-input="" value={input}
                                onChange={(e) => setInput(e.target.value)}
                                placeholder={t.placeholder}
                                disabled={isProcessing}
                                className="relative pr-24 py-7 rounded-[1.5rem] bg-white/90 dark:bg-[#0f1a1a]/70 border-blue-200/80 dark:border-blue-900/80 shadow-lg shadow-blue-500/5 focus:ring-4 focus:ring-blue-500/10 transition-all font-medium text-base h-16 outline-none text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                            />
                            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
                                {isProcessing ? (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        onClick={stopGeneration}
                                        className="h-10 w-10 p-0 rounded-2xl bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white animate-in zoom-in-75 transition-all"
                                    >
                                        <StopCircle className="h-5 w-5" />
                                    </Button>
                                ) : (
                                    <Button
                                        type="submit"
                                        disabled={!input.trim()}
                                        className="h-11 w-11 rounded-2xl bg-blue-600 shadow-lg shadow-blue-600/30 hover:scale-105 active:scale-95 transition-all p-0"
                                    >
                                        <Send className="h-5 w-5" />
                                    </Button>
                                )}
                            </div>
                        </form>
                        <div className="flex items-center justify-between mt-4 text-[11px] font-semibold text-blue-700/70 dark:text-blue-100/70">
                            <span className="flex items-center gap-2">
                                <Wand2 className="h-3.5 w-3.5" />
                                {t.askArtifact}
                            </span>
                            <span className="flex items-center gap-2">
                                <LayoutPanelLeft className="h-3.5 w-3.5" />
                                {t.canvasLabel} {previewData ? t.canvasReady : t.canvasIdle}
                            </span>
                        </div>
                    </div>
                </Card>
            </div>

            {/* --- Canvas Panel --- */}
            {
                (currentShowCanvas && currentPreviewData) && (
                    <div className="flex-1 h-full min-w-0 animate-in slide-in-from-right-12 duration-700 cubic-bezier(0,0,0.2,1)">
                        <Card className="h-full flex flex-col bg-[#081010] rounded-[2.5rem] overflow-hidden border border-blue-900/60 shadow-[0_20px_80px_rgba(0,0,0,0.6)]">
                            <div className="px-6 py-5 border-b border-blue-900/60 bg-[#0b1414]/70 backdrop-blur-2xl flex items-center justify-between shrink-0">
                                <div className="flex items-center gap-4">
                                    <div className="p-2.5 bg-blue-500/10 rounded-2xl border border-blue-500/20">
                                        {viewMode === "preview" ? <Monitor className="h-5 w-5 text-blue-400" /> : <Code2 className="h-5 w-5 text-amber-300" />}
                                    </div>
                                    <div>
                                        <h3 className="text-xs font-black text-blue-50 uppercase tracking-[0.2em]">{t.canvasTitle(currentPreviewData?.type || t.live)}</h3>
                                        <div className="flex bg-blue-900/60 rounded-xl p-1 mt-2">
                                            <button
                                                onClick={() => setViewMode("preview")}
                                                className={cn("px-4 py-1.5 text-[10px] uppercase font-black rounded-lg transition-all", viewMode === "preview" ? "bg-blue-500 text-white shadow-lg" : "text-blue-300/60 hover:text-blue-100")}
                                            >
                                                {t.liveRender}
                                            </button>
                                            <button
                                                onClick={() => setViewMode("code")}
                                                className={cn("px-4 py-1.5 text-[10px] uppercase font-black rounded-lg transition-all", viewMode === "code" ? "bg-blue-500 text-white shadow-lg" : "text-blue-300/60 hover:text-blue-100")}
                                            >
                                                {t.inspectCode}
                                            </button>
                                        </div>
                                        {viewMode === "preview" && (
                                            <div className="flex items-center gap-1 mt-1.5">
                                                {([["full", "Full"], ["desktop", "Desktop"], ["tablet", "Tablet"], ["mobile", "Mobile"]] as const).map(([size, label]) => (
                                                    <button
                                                        key={size}
                                                        onClick={() => setDeviceSize(size)}
                                                        className={cn(
                                                            "px-2 py-1 text-[9px] font-black uppercase rounded-md transition-all border",
                                                            deviceSize === size
                                                                ? "bg-blue-500 text-white border-blue-500 shadow-md"
                                                                : "text-blue-300/50 border-transparent hover:text-blue-200 hover:bg-blue-900/30"
                                                        )}
                                                    >
                                                        {label}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-10 w-10 text-blue-200/70 hover:text-white hover:bg-blue-900 rounded-2xl"
                                        onClick={() => navigator.clipboard.writeText(previewData?.data || "")}
                                    >
                                        <Copy className="h-4 w-4" />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-10 w-10 text-blue-200/70 hover:text-white hover:bg-blue-900 rounded-2xl"
                                        onClick={handleDownloadZip}
                                        title={t.downloadZip}
                                    >
                                        <Download className="h-4 w-4" />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-10 w-10 text-blue-200/70 hover:text-white hover:bg-blue-900 rounded-2xl"
                                        onClick={() => setShowGithubDialog(true)}
                                        title={t.pushToGithub}
                                    >
                                        <Github className="h-4 w-4" />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-10 w-10 text-blue-200/70 hover:text-rose-400 hover:bg-rose-500/10 rounded-2xl"
                                        onClick={() => {
                                            setShowCanvas(false);
                                            updateActiveTab({ showCanvas: false });
                                        }}
                                    >
                                        <X className="h-5 w-5" />
                                    </Button>
                                </div>
                            </div>

                            <div className="flex-1 overflow-auto relative bg-[#050505]">
                                {isModifying ? (
                                    <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#050505]/95 backdrop-blur-xl">
                                        <div className="relative mb-6">
                                            <div className="w-16 h-16 rounded-full border-[3px] border-blue-500/20 border-t-blue-500 animate-spin" />
                                            <div className="absolute inset-0 flex items-center justify-center">
                                                <Wrench className="h-6 w-6 text-blue-400 animate-pulse" />
                                            </div>
                                        </div>
                                        <p className="text-sm font-black text-blue-200 uppercase tracking-[0.2em]">Modification in Progress</p>
                                        <p className="text-[10px] text-blue-400/60 mt-2 font-semibold tracking-wider">Rewriting your artifact...</p>
                                        <div className="flex items-center gap-1.5 mt-4">
                                            {[0, 1, 2].map(i => (
                                                <div key={i} className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
                                            ))}
                                        </div>
                                    </div>
                                ) : viewMode === "preview" && currentPreviewData ? (
                                    <CanvasErrorBoundary>
                                        <div className="mx-auto transition-all duration-300 h-full"
                                             style={deviceSize !== "full"
                                               ? { width: deviceWidths[deviceSize], maxWidth: "100%",
                                                   border: "1px solid rgba(30,58,138,0.3)",
                                                   borderRadius: "12px", overflow: "hidden",
                                                   boxShadow: "0 20px 60px rgba(0,0,0,0.5)" }
                                               : undefined}>
                                        <LiveCanvas
                                            data={currentPreviewData.data || ""}
                                            type={currentPreviewData.type || "preview"}
                                            isStreaming={!!currentPreviewData.isStreaming}
                                        />
                                        </div>
                                    </CanvasErrorBoundary>
                                ) : (
                                    <div className="h-full bg-[#050505] p-8 font-mono text-sm overflow-auto scrollbar-thin scrollbar-thumb-blue-900">
                                        <pre className="text-blue-300/90 leading-relaxed selection:bg-blue-500/20 whitespace-pre-wrap">
                                            <code>{currentPreviewData?.data}</code>
                                        </pre>
                                    </div>
                                )}
                            </div>

                            <div className="px-6 py-3 border-t border-blue-900/40 bg-[#0b1414]/70 flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <div className={cn("w-2 h-2 rounded-full", currentPreviewData?.isStreaming ? "bg-amber-500 animate-pulse" : "bg-blue-500")} />
                                    <span className="text-[10px] text-blue-200/60 font-bold uppercase tracking-widest leading-none">
                                        {currentPreviewData?.isStreaming ? t.neuralLinkActive : t.syncComplete}
                                    </span>
                                </div>
                                <div className="text-[9px] border-blue-900 text-blue-200/50 font-black">
                                    {currentPreviewData?.language?.toUpperCase()} UTF-8
                                </div>
                            </div>
                        </Card>
                    </div>
                )
            }
            <style jsx global>{`
                @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;600;700;800&display=swap');
                .ai-assist {
                    font-family: "Space Grotesk", "IBM Plex Sans", system-ui, sans-serif;
                }
                .ai-assist .prose :where(code):not(:where([class~="not-prose"] *)) {
                    color: inherit;
                }
            `}</style>

            {/* GitHub Push Dialog */}
            {showGithubDialog && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-in fade-in duration-300">
                    <Card className="w-full max-w-md bg-[#0b1414] border border-blue-900/50 shadow-2xl p-8 rounded-[2rem] animate-in zoom-in-95 duration-300">
                        <div className="flex items-center gap-4 mb-8">
                            <div className="p-3 bg-white rounded-2xl">
                                <Github className="h-6 w-6 text-black" />
                            </div>
                            <div>
                                <h3 className="text-xl font-black text-white">{t.pushToGithub}</h3>
                                <p className="text-xs text-blue-200/50 mt-1">{t.githubAuth}</p>
                            </div>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="ml-auto text-blue-200/40 hover:text-white"
                                onClick={() => setShowGithubDialog(false)}
                            >
                                <X className="h-5 w-5" />
                            </Button>
                        </div>

                        <div className="space-y-6">
                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase tracking-widest text-blue-400">{t.enterGithubToken}</label>
                                <Input
                                    type="password"
                                    value={tempGithubToken}
                                    onChange={(e) => setTempGithubToken(e.target.value)}
                                    placeholder="ghp_xxxxxxxxxxxx"
                                    className="bg-white/5 border-blue-900/50 text-white placeholder:text-blue-900/50 rounded-xl h-12"
                                />
                                <p className="text-[9px] text-blue-200/30">
                                    Requires 'repo' scope. Get one at github.com/settings/tokens
                                </p>
                            </div>

                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase tracking-widest text-blue-400">{t.repositoryName}</label>
                                <Input
                                    value={githubRepoName}
                                    onChange={(e) => setGithubRepoName(e.target.value)}
                                    placeholder="repo-name"
                                    className="bg-white/5 border-blue-900/50 text-white placeholder:text-blue-900/50 rounded-xl h-12"
                                />
                            </div>

                            <Button
                                onClick={handlePushToGithub}
                                disabled={isPushingToGithub || !tempGithubToken || !githubRepoName}
                                className="w-full bg-blue-600 hover:bg-blue-500 text-white font-black uppercase tracking-widest py-6 rounded-2xl shadow-lg shadow-blue-500/20 disabled:opacity-50"
                            >
                                {isPushingToGithub ? t.pushingToGithub : t.pushToGithub}
                            </Button>
                        </div>
                    </Card>
                </div>
            )}
        </div >
    );
}


