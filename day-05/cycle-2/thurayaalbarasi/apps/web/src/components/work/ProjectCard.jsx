import './WorkSection.css';

/** One project card (a sheet of paper inside a folder). Every project on the site uses this card. */
export default function ProjectCard({ project, href }) {
  return (
    <div className="work-sheet">
      <span className="work-sheet-year">{project.year}</span>
      <span className="work-sheet-title">{project.title}</span>
      <span className="work-sheet-text">{project.summary}</span>
      {project.result && <span className="work-sheet-result">{project.result}</span>}
      <span className="work-sheet-tags">{project.tags.join(' · ')}</span>
      <a className="work-sheet-link" href={href}>
        Case study →
      </a>
    </div>
  );
}
