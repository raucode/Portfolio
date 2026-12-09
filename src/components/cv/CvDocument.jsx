import { Globe, Mail, MapPin } from "lucide-react";
import { FaGithub, FaLinkedin } from "react-icons/fa";
import { formatPeriod } from "../../lib/content/format";
import Rich from "../ui/Rich";

const bareUrl = (url = "") => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

function Section({ title, children, className = "" }) {
  return (
    <section className={`rs-section ${className}`}>
      <h2 className="rs-section__title">{title}</h2>
      {children}
    </section>
  );
}

function ContactItem({ icon, href, children }) {
  const Icon = icon;
  const content = <><Icon aria-hidden="true" /><span>{children}</span></>;
  return <li>{href ? <a href={href} target="_blank" rel="noreferrer">{content}</a> : content}</li>;
}

export default function CvDocument({ cv }) {
  if (!cv) return null;

  const { basics, summary, projects, experience, sections, meta } = cv;
  const labels = experience?.labels || {};
  const language = meta.language;

  return (
    <article className="rs" id="cv-document" lang={language}>
      <header className="rs-head">
        <div className="rs-head__id">
          <p className="rs-kicker">{bareUrl(basics.website)} / {meta.title.toLowerCase()}</p>
          <h1 className="rs-name">{basics.name}</h1>
          {basics.role ? <p className="rs-headline">{basics.role}</p> : null}
        </div>

        <ul className="rs-contact">
          {basics.email ? <ContactItem icon={Mail} href={`mailto:${basics.email}`}>{basics.email}</ContactItem> : null}
          {basics.website ? <ContactItem icon={Globe} href={basics.website}>{bareUrl(basics.website)}</ContactItem> : null}
          {basics.github ? <ContactItem icon={FaGithub} href={basics.github}>{bareUrl(basics.github)}</ContactItem> : null}
          {basics.linkedin ? <ContactItem icon={FaLinkedin} href={basics.linkedin}>{bareUrl(basics.linkedin)}</ContactItem> : null}
          {basics.location ? <ContactItem icon={MapPin}>{basics.location}</ContactItem> : null}
        </ul>
      </header>

      <div className="rs-body">
        <div className="rs-main">
          {summary ? (
            <Section title={sections.summary}>
              <p className="rs-summary">{summary}</p>
            </Section>
          ) : null}

          {experience?.jobs?.length ? (
            <Section title={labels.experience}>
              <div className="rs-jobs">
                {experience.jobs.map((job) => (
                  <article key={job.slug} className="rs-job">
                    <header className="rs-job__head">
                      <div>
                        <h3>{job.role}</h3>
                        <p className="rs-job__company">
                          {job.company}
                          {job.context ? <span> · {job.context}</span> : null}
                        </p>
                      </div>
                      <p className="rs-job__period">
                        {formatPeriod(job.period, language, labels.present)}
                        {job.location ? <span>{job.location}</span> : null}
                      </p>
                    </header>
                    {job.summary ? <p className="rs-job__summary">{job.summary}</p> : null}
                    {job.highlights?.length ? (
                      <ul className="rs-job__list">
                        {job.highlights.map((item) => <li key={item}><Rich text={item} /></li>)}
                      </ul>
                    ) : null}
                  </article>
                ))}
              </div>
            </Section>
          ) : null}

          {projects?.length ? (
            <Section title={sections.projects} className="rs-section--projects">
              <div className="rs-projects">
                {projects.map((project) => {
                  const link = project.links?.github || project.links?.demo;
                  return (
                    <article key={project.slug} className="rs-project">
                      <h3>{project.title}</h3>
                      <p>{project.summary}</p>
                      <p className="rs-project__meta">
                        <span>{project.stack.slice(0, 4).join(" · ")}</span>
                        {link ? <a href={link} target="_blank" rel="noreferrer">{bareUrl(link)}</a> : null}
                      </p>
                    </article>
                  );
                })}
              </div>
            </Section>
          ) : null}
        </div>

        <aside className="rs-side">
          {experience?.skills?.length ? (
            <Section title={labels.skills}>
              <dl className="rs-skills">
                {experience.skills.map((group) => (
                  <div key={group.group}>
                    <dt>{group.group}</dt>
                    {group.items.map((item) => <dd key={item}>{item}</dd>)}
                  </div>
                ))}
              </dl>
            </Section>
          ) : null}

          {experience?.languages?.length ? (
            <Section title={labels.languages}>
              <ul className="rs-langs">
                {experience.languages.map((lang) => (
                  <li key={lang.name}>
                    <div className="rs-langs__row">
                      <strong>{lang.name}</strong>
                      <span className="rs-meter" role="img" aria-label={`${lang.value}/5`}>
                        {[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= lang.value ? "on" : ""} />)}
                      </span>
                    </div>
                    <small>{lang.level}</small>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}

          {experience?.education?.length ? (
            <Section title={labels.education}>
              {experience.education.map((item) => (
                <div key={item.title} className="rs-edu">
                  <strong>{item.title}</strong>
                  <p>{item.detail}</p>
                </div>
              ))}
            </Section>
          ) : null}
        </aside>
      </div>
    </article>
  );
}
