import { motion } from 'framer-motion';

interface AboutProps {
    bio: string;
    skills: string[];
}

export function About({ bio, skills }: AboutProps) {
    return (
        <section id="about" className="py-32 px-4 bg-[var(--surface)]">
            <div className="max-w-4xl mx-auto">
                <motion.h2
                    initial={{ opacity: 0, x: -20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    className="text-3xl font-bold mb-12 text-[var(--text)] border-l-4 border-[var(--primary)] pl-6"
                >
                    About Me
                </motion.h2>

                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.2 }}
                    className="prose prose-lg text-[var(--text)]/80 max-w-none leading-relaxed"
                >
                    <p className="whitespace-pre-line">{bio}</p>
                </motion.div>

                <div className="mt-20">
                    <h3 className="text-lg font-semibold mb-6 text-[var(--text)]">Technical & Design Skills</h3>
                    <div className="flex flex-wrap gap-3">
                        {skills?.map((skill: string, index: number) => (
                            <motion.span
                                key={skill}
                                initial={{ opacity: 0, scale: 0.9 }}
                                whileInView={{ opacity: 1, scale: 1 }}
                                viewport={{ once: true }}
                                transition={{ delay: 0.05 * index }}
                                className="px-4 py-2 bg-[var(--background)] border border-[var(--text)]/10 rounded-lg text-[var(--text)] text-sm font-medium hover:border-[var(--primary)]/50 transition-colors cursor-default"
                            >
                                {skill}
                            </motion.span>
                        ))}
                    </div>
                </div>
            </div>
        </section>
    );
}
