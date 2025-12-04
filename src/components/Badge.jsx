export default function Badge({ children, color = "gray" }) {
  const colors = {
    emerald: "bg-emerald-100 text-emerald-800",
    blue: "bg-blue-100 text-blue-800",
    red: "bg-red-100 text-red-800",
  };
  return (
    <span className={`mt-2 inline-block px-3 py-1 rounded-full text-sm font-semibold ${colors[color] || colors.gray}`}>
      {children}
    </span>
  );
}