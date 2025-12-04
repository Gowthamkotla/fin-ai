import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';

export default function Charts({ transactions }) {
  const categoryData = transactions.reduce((acc, t) => {
    const cat = t.category || "Others";
    const existing = acc.find(item => item.name === cat);
    if (existing) existing.value += t.amount;
    else acc.push({ name: cat, value: t.amount });
    return acc;
  }, []);

  const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Card>
        <h3 className="text-xl font-bold mb-4">Spending by Category</h3>
        <ResponsiveContainer width="100%" height={300}>
          <PieChart>
            <Pie data={categoryData} cx="50%" cy="50%" labelLine={false} label={({name, value}) => `${name}: ₹${value.toLocaleString()}`} outerRadius={100} fill="#8884d8" dataKey="value">
              {categoryData.map((entry, i) => (
                <Cell key={`cell-${i}`} fill={COLORS[i % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip formatter={(v) => `₹${v.toLocaleString()}`} />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </Card>
    </div>
  );
}