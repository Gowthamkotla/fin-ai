// src/pages/TaxPlanner.jsx
import Card from '../components/Card';

const TAX_SAVINGS = [
  { name: "80C (PPF, ELSS, NSC, Life Insurance)", limit: 150000, icon: "Chart Increasing" },
  { name: "80D (Health Insurance)", limit: 25000, icon: "Heart" },
  { name: "HRA Exemption", limit: "Varies", icon: "Home" },
  { name: "Home Loan Interest (80EE/24)", limit: 200000, icon: "Building" },
  { name: "NPS Additional (80CCD(1B))", limit: 50000, icon: "Rocket" },
];

export default function TaxPlanner({ transactions }) {
  const salaryCredits = transactions
    .filter(t => t.type === 'credit' && /salary|credit/i.test(t.description))
    .reduce((sum, t) => sum + t.amount, 0);

  const insuranceDebits = transactions.filter(t => 
    /insurance|mediclaim|lic/i.test(t.description.toLowerCase())
  );

  const estimatedTaxable = salaryCredits > 0 ? salaryCredits * 0.75 : 0; // rough estimate
  const potentialSaving = 150000 + 25000 + 50000;

  return (
    <>
      <h1 className="text-4xl font-bold text-gray-800 mb-8">Tax Planner 2025–26</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-10">
        <Card>
          <h3 className="text-2xl font-bold mb-4">Quick Tax Snapshot</h3>
          <div className="space-y-4 text-lg">
            <div className="flex justify-between"><span>Estimated Salary Income</span><span className="font-bold">₹{salaryCredits.toLocaleString('en-IN')}</span></div>
            <div className="flex justify-between"><span>Rough Taxable Income</span><span className="font-bold text-orange-600">₹{estimatedTaxable.toLocaleString('en-IN')}</span></div>
            <div className="flex justify-between text-2xl font-bold"><span>Max Possible Saving</span><span className="text-emerald-600">₹2,25,000</span></div>
          </div>
        </Card>

        <Card>
          <h3 className="text-2xl font-bold mb-4">Detected Investments</h3>
          {insuranceDebits.length > 0 ? (
            <ul className="space-y-3">
              {insuranceDebits.slice(0, 5).map(t => (
                <li key={t.id} className="flex justify-between">
                  <span>{t.description}</span>
                  <span className="font-bold text-emerald-600">₹{t.amount}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-gray-500">No insurance/investment transactions found yet.</p>
          )}
        </Card>
      </div>

      <Card>
        <h2 className="text-2xl font-bold mb-6">Top Tax-Saving Options for You</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {TAX_SAVINGS.map(item => (
            <div key={item.name} className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center hover:border-emerald-500 transition">
              <span className="text-5xl mb-4 block">{item.icon}</span>
              <h4 className="font-bold text-lg">{item.name}</h4>
              <p className="text-3xl font-bold text-emerald-600 mt-2">
                {typeof item.limit === 'number' ? `₹${item.limit.toLocaleString()}` : item.limit}
              </p>
            </div>
          ))}
        </div>
        <p className="text-center mt-10 text-xl text-emerald-700 font-bold">
          Invest ₹2.25 Lakh → Save up to ₹70,200 in tax (30% slab)
        </p>
      </Card>
    </>
  );
}