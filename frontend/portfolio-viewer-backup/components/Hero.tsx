
import { motion } from 'framer-motion';

interface HeroProps {
    fullName: string;
    jobTitle: string;
    headline: string;
}

export function Hero({ fullName, jobTitle, headline }: HeroProps) {
    return (
        <section className="min-h-[80vh] flex flex-col justify-center items-center text-center px-4 relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-b from-[var(--primary)]/5 to-transparent -z-10" />
            <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, ease: "easeOut" }}
                className="max-w-4xl mx-auto"
            >
                <motion.span
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.2 }}
                    className="inline-block px-4 py-1.5 rounded-full bg-[var(--primary)]/10 text-[var(--primary)] text-sm font-medium mb-6 tracking-wide"
                >
                    {jobTitle}
                </motion.span>
                <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-8 text-[var(--text)]">
                    {fullName}
                </h1>
                <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.4 }}
                    className="text-xl md:text-2xl text-[var(--text)]/80 max-w-2xl mx-auto leading-relaxed"
                >
                    {headline}
                </motion.p>

                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.6 }}
                    className="flex gap-4 justify-center mt-12"
                >
                    <a href="#contact" className="px-8 py-3 bg-[var(--primary)] text-[var(--background)] rounded-lg font-medium hover:opacity-90 transition-opacity shadow-lg shadow-[var(--primary)]/20">
                        Get in Touch
                    </a>
                    <a href="#projects" className="px-8 py-3 bg-[var(--surface)] text-[var(--text)] border border-[var(--text)]/10 rounded-lg font-medium hover:bg-[var(--text)]/5 transition-colors">
                        View Work
                    </a>
                </motion.div>
            </motion.div>
        </section>
    );
}
