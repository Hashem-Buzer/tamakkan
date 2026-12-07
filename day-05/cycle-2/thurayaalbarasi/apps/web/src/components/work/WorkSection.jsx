import { useEffect, useState } from 'react';
import Folder from '../ui/Folder';
import RubberSegment from '../ui/RubberSegment';
import ProjectCard from './ProjectCard';
import { folderPaperColor, projects, workCategories } from '../../data/work';
import './WorkSection.css';

const useNarrow = () => {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 720px)');
    const update = () => setNarrow(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return narrow;
};

/**
 * Work section: rubber segment filter + one folder per category.
 * "All" shows every folder side by side (sheets stack up when opened);
 * a single category shows one large folder whose sheets spread out.
 * Click a folder to open it, click a sheet to zoom in, drag sheets around.
 */
export default function WorkSection({ hrefBase = '/work/' }) {
  const [filter, setFilter] = useState('all');
  const narrow = useNarrow();
  const single = filter !== 'all';
  const shown = single ? workCategories.filter(c => c.id === filter) : workCategories;

  // Short labels and the small size on phones, so the filter fits at 360px.
  const options = [
    { value: 'all', label: 'All' },
    ...workCategories.map(c => ({ value: c.id, label: narrow ? c.short : c.label }))
  ];

  return (
    <div className="work-section">
      <div className="work-filter">
        <RubberSegment
          items={options}
          value={filter}
          onChange={setFilter}
          size={narrow ? 'sm' : 'md'}
          aria-label="Filter projects"
        />
      </div>

      <div className={single ? 'work-folders is-single' : 'work-folders'}>
        {shown.map(category => {
          const list = projects.filter(p => p.category === category.id);
          return (
            <figure className="work-folder" key={`${filter}-${category.id}`}>
              <Folder
                label={category.label}
                color={category.color}
                paperColor={folderPaperColor}
                theme="light"
                mode="flap"
                variant="solid"
                tabPosition="right"
                layout={single && !narrow ? 'spread' : 'stack'}
                size={single && !narrow ? 1.55 : 1.15}
                tilt={0.5}
                bounce={0.4}
                peek
                intro
                draggable
                zoomOnClick
                items={list.map(p => ({ title: p.title, content: <ProjectCard project={p} href={`${hrefBase}${p.slug}`} /> }))}
              />
              <figcaption>
                <strong>{category.label}</strong>
                <span>
                  {list.length === 0
                    ? 'Coming soon'
                    : `${list.length} ${list.length === 1 ? 'project' : 'projects'} · click to open`}
                </span>
              </figcaption>
            </figure>
          );
        })}
      </div>
    </div>
  );
}
