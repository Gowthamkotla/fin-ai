// src/pages/FraudCheck.jsx
import Card from '../components/Card';

export default function FraudCheck({ anomalies = [] }) {
  const high = anomalies.filter(a => a.severity === "high").length;
  const medium = anomalies.filter(a => a.severity === "medium").length;

  return (
    <>
      <h1 className="text-4xl font-bold text-gray-800 mb-8">Fraud & Anomaly Detector</h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
        <Card className="text-center">
          <p className="text-6xl font-bold text-red-600">{high}</p>
          <p className="text-gray-600 mt-2">High Risk</p>
        </Card>
        <Card className="text-center">
          <p className="text-6xl font-bold text-orange-600">{medium}</p>
          <p className="text-gray-600 mt-2">Medium Risk</p>
        </Card>
        <Card className="text-center">
          <p className="text-6xl font-bold text-gray-800">{anomalies.length}</p>
          <p className="text-gray-600 mt-2">Total Flags</p>
        </Card>
      </div>

      <Card>
        <h2 className="text-2xl font-bold mb-6">Flagged Transactions</h2>
        {anomalies.length === 0 ? (
          <p className="text-center py-12 text-gray-500 text-xl">
            No suspicious activity detected. Your account is clean!
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-gray-100">
                <tr>
                  <th className="p-4">Date</th>
                  <th className="p-4">Description</th>
                  <th className="p-4">Amount</th>
                  <th className="p-4">Reason</th>
                  <th className="p-4">Severity</th>
                </tr>
              </thead>
              <tbody>
                {anomalies.map(a => (
                  <tr key={a.id} className="border-b hover:bg-red-50">
                    <td className="p-4">{new Date(a.date).toLocaleDateString('en-IN')}</td>
                    <td className="p-4 font-medium">{a.description}</td>
                    <td className="p-4 font-bold text-red-600">₹{a.amount.toLocaleString('en-IN')}</td>
                    <td className="p-4">{a.reason}</td>
                    <td className="p-4">
                      <span className={`px-3 py-1 rounded-full text-sm font-bold ${
                        a.severity === 'high' ? 'bg-red-100 text-red-800' :
                        a.severity === 'medium' ? 'bg-orange-100 text-orange-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {a.severity.toUpperCase()}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}