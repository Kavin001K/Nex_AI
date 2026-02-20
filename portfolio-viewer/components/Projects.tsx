import { ExternalLink } from 'lucide-react';
import { motion } from 'framer-motion';
import Image from 'next/image';

interface Project {
    id: string;
    name: string;
    description: string;
    image_url: string;
    project_url: string;
    technologies: string[];
}

interface ProjectsProps {
    projects: Project[];
}

const container = {
    hidden: { opacity: 0 },
    show: {
        opacity: 1,
        transition: {
            staggerChildren: 0.1
        }
    }
};

const item = {
    hidden: { opacity: 0, y: 30 },
    show: { opacity: 1, y: 0 }
};

export function Projects({ projects }: ProjectsProps) {
    return (
        <section id="projects" className="py-32 px-4 bg-[var(--background)]">
            <div className="max-w-6xl mx-auto">
                <h2 className="text-3xl font-bold mb-16 text-[var(--text)] border-l-4 border-[var(--secondary)] pl-6">Featured Work</h2>
                <motion.div
                    variants={container}
                    initial="hidden"
                    whileInView="show"
                    viewport={{ once: true }}
                    className="grid md:grid-cols-2 lg:grid-cols-3 gap-8"
                >
                    {projects?.map((project) => (
                        <motion.div variants={item} key={project.id} className="group bg-[var(--surface)] rounded-2xl overflow-hidden border border-[var(--text)]/5 hover:border-[var(--primary)]/20 hover:shadow-2xl hover:shadow-[var(--primary)]/5 transition-all duration-500 flex flex-col">
                            {project.image_url && (
                                <div className="aspect-video relative overflow-hidden bg-[var(--background)]">
                                    <Image
                                        src={project.image_url}
                                        alt={project.name}
                                        fill
                                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                                        className="object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                                    />
                                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors duration-300 pointer-events-none" />
                                </div>
                            )}
                            <div className="p-8 flex-1 flex flex-col">
                                <div className="flex justify-between items-start mb-4">
                                    <h3 className="text-xl font-bold text-[var(--text)] group-hover:text-[var(--primary)] transition-colors">
                                        {project.name}
                                    </h3>
                                    {project.project_url && (
                                        <a href={project.project_url} target="_blank" rel="noopener noreferrer" className="text-[var(--text)]/40 hover:text-[var(--primary)] transition-colors p-1">
                                            <ExternalLink size={20} />
                                        </a>
                                    )}
                                </div>
                                <p className="text-[var(--text)]/70 mb-6 line-clamp-3 text-sm leading-relaxed flex-1">
                                    {project.description}
                                </p>
                                <div className="flex flex-wrap gap-2 mt-auto">
                                    {project.technologies?.slice(0, 3).map((tech: string) => (
                                        <span key={tech} className="text-xs font-medium text-[var(--text)]/60 px-2.5 py-1 bg-[var(--background)] rounded-md border border-[var(--text)]/5">
                                            {tech}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        </motion.div>
                    ))}
                </motion.div>
            </div>
        </section>
    );
}
