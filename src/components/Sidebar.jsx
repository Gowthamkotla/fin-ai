// src/components/Sidebar.jsx
import { NavLink } from 'react-router-dom';

export default function Sidebar({ user, logout, currentPath }) {
  const navItems = [
   { to: "/", label: "Dashboard", icon: "House" },
   { to: "/fraud", label: "Fraud Check", icon: "Warning" },
   { to: "/tax", label: "Tax Planner", icon: "Calculator" },
 ];

 return (
   <div className="w-72 bg-gradient-to-b from-emerald-700 to-teal-800 text-white p-8 flex flex-col">
     <h1 className="text-4xl font-black mb-12">FinAI</h1>
     
     <nav className="flex-1">
       {navItems.map(item => (
         <NavLink
           key={item.to}
           to={item.to}
           className={({ isActive }) =>
             `flex items-center gap-4 px-6 py-4 rounded-xl text-lg font-medium mb-3 transition ${
               isActive ? 'bg-white text-emerald-700 shadow-lg' : 'hover:bg-white/10'
             }`
           }
         >
           <span className="text-2xl">{item.icon}</span>
           <span>{item.label}</span>
         </NavLink>
       ))}
     </nav>

     <div className="border-t border-white/20 pt-6">
       <p className="text-sm opacity-90 mb-2">{user.email}</p>
       <button
         onClick={logout}
         className="w-full py-3 bg-white/20 rounded-xl hover:bg-white/30 transition"
       >
         Logout
       </button>
     </div>
   </div>
 );
}