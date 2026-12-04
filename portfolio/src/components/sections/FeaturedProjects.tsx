"use client";

import { ExternalLink, ArrowUpRight } from "lucide-react";
import { Github } from "lucide-brands";
import { AnimatedSection } from "@/components/ui/AnimatedSection";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { BlurredStagger } from "@/components/ui/blurred-stagger-text";
import { projects } from "@/lib/data";
import type { Project } from "@/lib/types";

function ProjectRow({ project, index }: { project: Project; index: number }) {
  const projectNumber = String(index + 1).padStart(2, "0");

  return (
    <article className="group relative py-8 sm:py-10 lg:py-12 px-3 sm:px-6 -mx-3 sm:-mx-6 rounded-xl border border-transparent hover:border-border/80 hover:bg-surface/15 transition-all duration-300">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-12 items-start">
        {/* Left column: Number anchor, category, status & large editorial title */}
        <div className="lg:col-span-5 space-y-3 sm:space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            {/* Circular index anchor echoing the portfolio's technical timeline markers */}
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-full border border-border/80 bg-bg/80 font-mono text-[11px] font-medium text-text-muted group-hover:border-accent/60 group-hover:text-accent transition-colors duration-300 tabular-nums">
              {projectNumber}
            </span>

            <span className="label-mono text-accent text-xs">
              {project.category}
            </span>

            {project.demoUrl && (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono text-highlight bg-accent/15 border border-accent/30">
                <span className="w-1.5 h-1.5 rounded-full bg-highlight animate-pulse" />
                Live
              </span>
            )}
          </div>

          <h3 className="font-heading font-semibold text-2xl sm:text-3xl lg:text-[2.125rem] leading-[1.15] tracking-tight text-text-primary group-hover:text-highlight transition-colors duration-300">
            <BlurredStagger text={project.title} delay={0.02} />
          </h3>
        </div>

        {/* Right column: Description, tech stack & touch-friendly action links */}
        <div className="lg:col-span-7 space-y-5 sm:space-y-6">
          <p className="body-lg text-sm sm:text-base md:text-[17px] text-text-secondary leading-relaxed max-w-2xl">
            {project.description}
          </p>

          {/* Technologies */}
          <div className="flex flex-wrap gap-2">
            {project.technologies.map((tech) => (
              <span
                key={tech}
                className="px-2.5 py-1 text-xs font-mono text-text-muted border border-border/80 rounded-md bg-surface/10 group-hover:border-border-strong transition-colors duration-300"
              >
                {tech}
              </span>
            ))}
          </div>

          {/* Action Links */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href={project.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-border/80 hover:border-accent/60 bg-surface/10 hover:bg-surface/30 active:bg-surface/40 text-xs sm:text-sm text-text-secondary hover:text-highlight transition-all duration-200 group/link active:scale-[0.98]"
            >
              <Github size={15} />
              <span>Source</span>
              <ArrowUpRight
                size={14}
                className="text-text-muted group-hover/link:text-highlight group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5 transition-all duration-200"
              />
            </a>

            {project.demoUrl && (
              <a
                href={project.demoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-accent/40 hover:border-accent bg-accent/10 hover:bg-accent/20 active:bg-accent/30 text-xs sm:text-sm text-highlight transition-all duration-200 group/link active:scale-[0.98]"
              >
                <ExternalLink size={15} />
                <span>Live Demo</span>
                <ArrowUpRight
                  size={14}
                  className="text-highlight/80 group-hover/link:text-highlight group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5 transition-all duration-200"
                />
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

export function FeaturedProjects() {
  const featuredProjects = projects
    .filter((p) => p.featured)
    .sort((a, b) => a.order - b.order);

  return (
    <section id="work" className="py-16 sm:py-20 md:py-28 lg:py-32">
      <div className="section-container">
        <AnimatedSection>
          <SectionHeader title="SELECTED WORK" />
        </AnimatedSection>

        <div className="divide-y divide-border/70 border-y border-border/70">
          {featuredProjects.map((project, i) => (
            <AnimatedSection key={project.id} delay={i * 0.1}>
              <ProjectRow project={project} index={i} />
            </AnimatedSection>
          ))}
        </div>
      </div>
    </section>
  );
}
