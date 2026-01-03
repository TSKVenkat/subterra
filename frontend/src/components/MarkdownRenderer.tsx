import ReactMarkdown from 'react-markdown';

interface MarkdownRendererProps {
    content: string;
    className?: string;
}

export default function MarkdownRenderer({ content, className = '' }: MarkdownRendererProps) {
    return (
        <div className={`markdown-content ${className}`}>
            <ReactMarkdown
                components={{
                    h1: ({ children }) => <h1 className="text-2xl font-bold mb-4 text-text">{children}</h1>,
                    h2: ({ children }) => <h2 className="text-xl font-bold mb-3 text-text">{children}</h2>,
                    h3: ({ children }) => <h3 className="text-lg font-semibold mb-2 text-text">{children}</h3>,
                    p: ({ children }) => <p className="mb-3 text-text leading-relaxed">{children}</p>,
                    strong: ({ children }) => <strong className="font-bold text-primary">{children}</strong>,
                    em: ({ children }) => <em className="italic text-text-secondary">{children}</em>,
                    ul: ({ children }) => <ul className="list-disc list-inside mb-3 space-y-1">{children}</ul>,
                    ol: ({ children }) => <ol className="list-decimal list-inside mb-3 space-y-1">{children}</ol>,
                    li: ({ children }) => <li className="text-text">{children}</li>,
                    blockquote: ({ children }) => (
                        <blockquote className="border-l-4 border-primary pl-4 my-3 italic text-text-secondary bg-surface-variant/50 py-2 rounded-r">
                            {children}
                        </blockquote>
                    ),
                    code: ({ children }) => (
                        <code className="bg-surface-variant px-1.5 py-0.5 rounded text-sm font-mono text-critical">
                            {children}
                        </code>
                    ),
                    a: ({ href, children }) => (
                        <a href={href} className="text-primary underline hover:text-primary-dark" target="_blank" rel="noopener noreferrer">
                            {children}
                        </a>
                    ),
                }}
            >
                {content}
            </ReactMarkdown>
        </div>
    );
}
