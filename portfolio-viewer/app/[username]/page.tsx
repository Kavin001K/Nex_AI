
import { supabase } from '@/lib/supabase';
import { PortfolioConfig } from '@/types/portfolio';
import { notFound } from 'next/navigation'; // Correct import for App Router
import { Metadata } from 'next';
import { Hero } from '@/components/Hero';
import { About } from '@/components/About';
import { Projects } from '@/components/Projects';
import { Contact } from '@/components/Contact';

// Force dynamic rendering
export const dynamic = 'force-dynamic';

async function getPortfolioData(username: string) {
    const { data, error } = await supabase
        .from('profiles')
        .select('*, portfolio_projects(*)')
        .eq('username', username)
        .single();

    if (error || !data) return null;
    return data;
}

export async function generateMetadata({ params }: { params: { username: string } }): Promise<Metadata> {
    const profile = await getPortfolioData(params.username);
    if (!profile) return { title: 'Portfolio Not Found' };

    return {
        title: `${profile.full_name} - ${profile.headline}`,
        description: profile.bio?.substring(0, 160),
        openGraph: {
            title: profile.full_name,
            description: profile.headline,
            images: profile.avatar_url ? [profile.avatar_url] : [],
        },
    };
}

export default async function PortfolioPage({ params }: { params: { username: string } }) {
    const profile = await getPortfolioData(params.username);

    if (!profile) {
        notFound();
    }

    const config: PortfolioConfig = profile.portfolio_config || {
        theme: {
            font: 'Inter',
            palette: {
                primary: '#2563eb',
                secondary: '#64748b',
                background: '#f8fafc',
                surface: '#ffffff',
                text: '#0f172a'
            },
            style: 'modern'
        },
        sections: []
    };

    const { theme } = config;

    // Construct Google Fonts URL
    const fontName = theme.font.split(' ').join('+');
    const fontUrl = `https://fonts.googleapis.com/css2?family=${fontName}:wght@400;500;700&display=swap`;

    // Advanced Theme Styles
    const themeStyles = {
        '--primary': theme.palette.primary,
        '--secondary': theme.palette.secondary,
        '--background': theme.palette.background,
        '--surface': theme.palette.surface,
        '--text': theme.palette.text,
        fontFamily: `"${theme.font}", sans-serif`,
    } as React.CSSProperties;

    return (
        <div style={themeStyles} className={`min-h-screen bg-[var(--background)] text-[var(--text)] font-sans selection:bg-[var(--primary)] selection:text-[var(--background)]`}>
            {/* Dynamic Font Loading */}
            <link rel="preconnect" href="https://fonts.googleapis.com" />
            <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
            <link href={fontUrl} rel="stylesheet" />
            <style>{`
          :root {
            --primary: ${theme.palette.primary};
            --secondary: ${theme.palette.secondary};
            --background: ${theme.palette.background};
            --surface: ${theme.palette.surface};
            --text: ${theme.palette.text};
          }
        `}</style>

            {/* JSON-LD for SEO */}
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify({
                        '@context': 'https://schema.org',
                        '@type': 'Person',
                        name: profile.full_name,
                        jobTitle: profile.job_title,
                        description: profile.headline,
                        url: `https://nex.ai/${profile.username}`,
                        sameAs: [
                            profile.linkedin_url,
                            profile.github_url,
                            profile.portfolio_url
                        ].filter(Boolean)
                    })
                }}
            />

            <Hero
                fullName={profile.full_name}
                jobTitle={profile.job_title}
                headline={profile.headline}
            />

            <About
                bio={profile.bio}
                skills={profile.skills}
            />

            <Projects
                projects={profile.portfolio_projects || []}
            />

            <Contact
                email={profile.email}
                linkedin={profile.linkedin_url}
                github={profile.github_url}
                fullName={profile.full_name}
            />
        </div>
    );
}
