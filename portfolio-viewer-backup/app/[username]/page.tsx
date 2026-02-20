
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
        theme: { primaryColor: '#2563eb', font: 'Inter', style: 'modern' },
        sections: []
    };

    const { theme } = config;

    // Basic Theme Styles
    const themeStyles = {
        '--primary': theme.primaryColor,
        fontFamily: theme.font,
    } as React.CSSProperties;

    return (
        <div style={themeStyles} className={`min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-primary/20`}>
            <style>{`
        :root {
          --primary: ${theme.primaryColor};
        }
      `}</style>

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
