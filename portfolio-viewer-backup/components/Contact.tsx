
import { Mail, Github, Linkedin } from 'lucide-react';

interface ContactProps {
    email: string;
    linkedin: string;
    github: string;
    fullName: string;
}

export function Contact({ email, linkedin, github, fullName }: ContactProps) {
    return (
        <section id="contact" className="py-32 px-4 bg-[#0f172a] text-white overflow-hidden relative">
            <div className="absolute inset-0 bg-[var(--primary)]/20 opacity-30 blur-[100px] rounded-full w-[500px] h-[500px] -top-52 -right-52 pointer-events-none mix-blend-screen" />

            <div className="max-w-4xl mx-auto text-center relative z-10">
                <h2 className="text-4xl md:text-5xl font-bold mb-8 tracking-tight">Let's build something next-gen.</h2>
                <p className="text-white/60 text-lg md:text-xl mb-16 max-w-xl mx-auto leading-relaxed">
                    Open to new opportunities, collaborations, and coffee chats.
                </p>

                <div className="flex justify-center gap-8 mb-20">
                    {linkedin && (
                        <a href={linkedin} target="_blank" rel="noopener noreferrer" className="p-4 bg-white/5 rounded-full hover:bg-[var(--primary)] hover:scale-110 transition-all duration-300 backdrop-blur-sm border border-white/10 group">
                            <Linkedin size={28} className="text-white/80 group-hover:text-white" />
                        </a>
                    )}
                    {github && (
                        <a href={github} target="_blank" rel="noopener noreferrer" className="p-4 bg-white/5 rounded-full hover:bg-[var(--primary)] hover:scale-110 transition-all duration-300 backdrop-blur-sm border border-white/10 group">
                            <Github size={28} className="text-white/80 group-hover:text-white" />
                        </a>
                    )}
                    {email && (
                        <a href={`mailto:${email}`} className="p-4 bg-white/5 rounded-full hover:bg-[var(--primary)] hover:scale-110 transition-all duration-300 backdrop-blur-sm border border-white/10 group">
                            <Mail size={28} className="text-white/80 group-hover:text-white" />
                        </a>
                    )}
                </div>

                <div className="h-px w-full max-w-xs mx-auto bg-gradient-to-r from-transparent via-white/10 to-transparent mb-8" />

                <p className="text-white/40 text-sm font-medium tracking-wide">
                    © {new Date().getFullYear()} {fullName}. All rights reserved.
                </p>
            </div>
        </section>
    );
}
