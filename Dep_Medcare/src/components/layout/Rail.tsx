import { NavLink } from 'react-router';
import { NAV_ITEMS } from '../../dashboard/navigation';
import { logo } from '../../assets/global_image/global';

/** Icon rail. One icon per top-level item from navbar.json. The label shows as a tooltip. */
export function Rail() {
  return (
    <nav className="rail" aria-label="Main navigation">
      <div className="rail__logo">
        <img src={logo} alt="" aria-hidden="true" className="rail__logo-img" />
      </div>
      <div className="rail__nav">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.id}
              to={item.to}
              end={item.end}
              className="rail__item"
            >
              <Icon aria-hidden="true" />
              <span className="rail__label">{item.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
