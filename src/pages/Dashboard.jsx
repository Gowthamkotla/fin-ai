// src/pages/Dashboard.jsx
import Card from '../components/Card';
import Badge from '../components/Badge';

export default function Dashboard({ transactions = [], health, anomalies = [], insights = [] }) {
  if (transactions.length === 0) {
    return (
      <div className="text-center py-32">
        <p className="text-3xl text-gray-500">Upload your bank statement to see the magic</p>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-4xl font-bold mb-8">Your Dashboard</h1>

      {/* Big Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-10">
        <Card>
          <p className="text-gray-600 text-sm">Health Score</p>
          <p className="text-5xl font-bold text-emerald-600">{health.score}</p>
          <Badge color={health.score >= 700 ? "emerald" : "red"}>Grade {health.grade}</Badge>
        </Card>
        <Card>
          <p className="text-gray-600 text-sm">Fraud Alerts</p>
          <p className="text-5xl font-bold text-red-600">{anomalies.length}</p>
        </Card>
        <Card>
          <p className="text-gray-600 text-sm">Savings Rate</p>
          <p className="text-5xl font-bold text-blue-600">{health.savingsRate}%</p>
        </Card>
        <Card>
          <p className="text-gray-600 text-sm">Transactions</p>
          <p className="text-5xl font-bold">{transactions.length}</p>
        </Card>
      </div>

      {/* Insights */}
      {insights.length > 0 && (
        <Card className="mb-8">
          <h2 className="text-2xl font-bold mb-4">AI Insights</h2>
          {insights.map((txt, i) => (
            <p key={i} className="text-lg mb-2">• {txt}</p>
          ))}
        </Card>
      )}

      {/* Simple Table Preview */}
      <Card>
        <h2 className="text-2xl font-bold mb-4">Recent Transactions</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-gray-100">
              <tr>
                <th className="p-3">Date</th>
                <th className="p-3">Description</th>
                <th className="p-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {transactions.slice(0, 10).map(t => (
                <tr key={t.id} className="border-b">
                  <td className="p-3">{t.date}</td>
                  <td className="p-3">{t.description}</td>
                  <td className={`p-3 text-right font-bold ${t.type === 'debit' ? 'text-red-600' : 'text-green-600'}`}>
                    ₹{t.amount.toLocaleString('en-IN')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}