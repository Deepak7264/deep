import { NavLink } from 'react-router';
import { findNavItem } from '../../dashboard/navigation';

/** Sub-item tabs for a section. The items come from navbar.json, so new sub items need no code change here. */
export function SectionTabs({ sectionId }: { sectionId: string }) {
  const section = findNavItem(sectionId);
  if (!section || section.children.length === 0) return null;

  return (
    <nav className="view-tabs" aria-label={`${section.label} sections`}>
      {section.children.map((child) => (
        <NavLink key={child.to + child.label} to={child.to} end={child.end ?? false} className="view-tab">
          <span className="view-tab__text">
            <span className="view-tab__title">{child.label}</span>
          </span>
        </NavLink>
      ))}
    </nav>
  );
}
