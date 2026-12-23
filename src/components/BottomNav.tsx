import { NavLink, useLocation } from "react-router-dom";
import { FiHome, FiFileText, FiPlusCircle, FiSettings, FiTarget } from "react-icons/fi";

export default function BottomNav() {
  const { pathname } = useLocation();
  const cls = ({ isActive }: { isActive: boolean }) =>
    `nav-item ${isActive ? "active" : ""}`;
  return (
    <nav className="bottom-nav">
      <NavLink to="JejakUang/" className={cls} end>
        <span className="icon" aria-hidden="true"><FiHome /></span>
        <span>Home</span>
      </NavLink>
      <NavLink to="JejakUang/laporan" className={cls}>
        <span className="icon" aria-hidden="true"><FiFileText /></span>
        <span>Laporan</span>
      </NavLink>
      <NavLink to="JejakUang/tambah" className={cls}>
        <span className="icon" aria-hidden="true"><FiPlusCircle /></span>
        <span>Tambah</span>
      </NavLink>
      <NavLink to="JejakUang/rencana/goals" className={({isActive})=>cls({isActive:isActive||pathname.startsWith("/JejakUang/rencana")})}>
        <span className="icon" aria-hidden="true"><FiTarget /></span>
        <span>Rencana</span>
      </NavLink>
      <NavLink to="JejakUang/settings" className={cls}>
        <span className="icon" aria-hidden="true"><FiSettings /></span>
        <span>Settings</span>
      </NavLink>
    </nav>
  );
}
