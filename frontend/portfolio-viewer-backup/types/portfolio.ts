
export interface PortfolioConfig {
    theme: {
        font: string; // Google Font Name (e.g., 'Playfair Display')
        palette: {
            primary: string;
            secondary: string;
            background: string;
            surface: string;
            text: string;
        };
        style: 'modern' | 'minimal' | 'bold' | 'creative';
    };
    sections: Section[];
}

export type Section =
    | { type: 'hero'; headline: string; subheadline: string }
    | { type: 'about'; content: string; keyPoints?: string[] }
    | { type: 'projects'; items: ProjectItem[] }
    | { type: 'contact'; email: string; phone?: string };

export interface ProjectItem {
    title: string;
    description: string;
    link?: string;
    tags?: string[];
    imageUrl?: string;
}
