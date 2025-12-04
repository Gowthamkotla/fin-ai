// financialBrain.js - COMPLETE REPLACEMENT

// ─────────────────────────────────────────────────────────────
// 1. CATEGORIZER (Helper)
// ─────────────────────────────────────────────────────────────
const categorizeTransaction = (desc) => {
  if (!desc) return "Others";
  const lower = desc.toLowerCase();
  
  if (lower.includes("salary") || lower.includes("credit") || lower.includes("received") || lower.includes("deposit")) return "Income";
  if (/swiggy|zomato|uber|ola|rapido|food|restaurant|dining|tea|coffee/i.test(lower)) return "Food & Dining";
  if (/amazon|flipkart|myntra|ajio|shopping|cloth|zara|h&m|shoe/i.test(lower)) return "Shopping";
  if (/netflix|spotify|prime|hotstar|subscription|apple|google/i.test(lower)) return "Subscriptions";
  if (/electricity|broadband|mobile|recharge|bill|bescom|airtel|jio|vodafone/i.test(lower)) return "Bills";
  if (/zerodha|groww|sip|mutual|stock|invest|ppf|lic|premium/i.test(lower)) return "Investments";
  if (/upi|transfer|paid to/i.test(lower)) return "UPI & Transfers";
  
  return "Others";
};

// ─────────────────────────────────────────────────────────────
// 2. THE NEW EXTRACTOR (FIXES 11 CRORE & PHONEPE BUG)
// ─────────────────────────────────────────────────────────────
export const extractTransactionsFromText = (rawText) => {
    if (!rawText) return [];

    const lines = rawText.split('\n');
    const extracted = [];

    // --- A. SPECIAL HANDLER FOR PHONEPE/GPAY SCREENSHOTS ---
    if (rawText.includes("Paid to") || rawText.includes("Transaction Successful") || rawText.includes("Payment of")) {
        // Look for "₹1,234" pattern specifically
        const upiPattern = /[₹]\s*([\d,]+(?:\.\d{2})?)/;
        const upiMatch = rawText.match(upiPattern);
        
        if (upiMatch) {
            const amount = parseFloat(upiMatch[1].replace(/,/g, ''));
            return [{
                date: new Date(), // Screenshots imply "Just now"
                description: "UPI Transfer (Screenshot)",
                amount: amount,
                type: 'debit',
                category: 'UPI & Transfers'
            }];
        }
    }

    // --- B. STANDARD BANK STATEMENT PARSER ---
    lines.forEach(line => {
        // 1. STRICT REGEX: Only grab numbers that have ₹, Rs, or INR near them
        // OR standard statement format: "Date Desc Amount"
        // This stops it from grabbing "119206087" (IDs)
        
        // Regex looks for: Currency Symbol -> Optional Space -> Digits
        const currencyMatch = line.match(/(?:₹|Rs\.?|INR|Amt)\s*([\d,]+\.\d{2})/i);
        
        // Fallback: Look for numbers at the specific end of a line (common in PDFs)
        const endOfLineMatch = line.match(/\s([\d,]+\.\d{2})(?:\s*(?:Cr|Dr))?$/i);

        let amountStr = currencyMatch ? currencyMatch[1] : (endOfLineMatch ? endOfLineMatch[1] : null);

        if (amountStr) {
            const amount = parseFloat(amountStr.replace(/,/g, ''));

            // SAFETY VALVE: Ignore amounts > 1 Crore (likely IDs) unless it says "Investment"
            if (amount > 10000000 && !line.toLowerCase().includes("invest")) {
                return; // SKIP THIS LINE
            }

            // Determine Type (Credit/Debit)
            const type = (line.toLowerCase().includes("cr") || line.toLowerCase().includes("credit") || line.toLowerCase().includes("deposit")) 
                         ? 'credit' : 'debit';

            extracted.push({
                date: new Date(), // You can add date parsing regex here if needed
                description: line.replace(/[\d,]+\.\d{2}/, '').trim().substring(0, 30), // Clean text
                amount: amount,
                type: type,
                category: categorizeTransaction(line)
            });
        }
    });

    return extracted;
};

// ─────────────────────────────────────────────────────────────
// 3. THE AGGRESSIVE CLEANER (Refined)
// ─────────────────────────────────────────────────────────────
export const processTransactions = (rawTransactions) => {
  if (!Array.isArray(rawTransactions)) return [];

  const today = new Date(); 

  return rawTransactions.map(t => {
    // 🛡️ 1. DATE TIME TRAVEL
    let dateObj = new Date(); 
    if (t.date) {
      const parsed = new Date(t.date);
      if (!isNaN(parsed.getTime())) {
        dateObj = parsed > today ? today : parsed; 
      }
    }

    // 🛡️ 2. AMOUNT SANITIZER
    let amount = parseFloat(t.amount);
    if (isNaN(amount)) amount = 0;

    // 🛡️ 3. TEXT SCRUBBER
    let cleanDesc = (t.description || "Unknown").trim();
    const isGarbage = /^[a-zA-Z0-9]{1,5}$/.test(cleanDesc.replace(/[^a-zA-Z0-9]/g, '')); 
    
    if (cleanDesc.length < 3 || isGarbage) cleanDesc = "Unknown Transaction"; 

    return {
      ...t,
      id: t.id || Math.random().toString(36).substr(2, 9),
      date: dateObj.toISOString().split('T')[0],
      amount: Math.abs(amount),
      description: cleanDesc, 
      category: t.category || categorizeTransaction(cleanDesc), // Use existing or recategorize
      type: t.type || 'debit'
    };
  })
  .filter(t => t.amount > 0) // Remove zero values
  .sort((a, b) => new Date(b.date) - new Date(a.date));
};

// ─────────────────────────────────────────────────────────────
// 4. STATS CALCULATORS (NEW - Fixes Tax/Wealth 0 issue)
// ─────────────────────────────────────────────────────────────

export const calculateWealthStats = (transactions) => {
    const assets = transactions
        .filter(t => t.category === 'Investments' || t.type === 'credit')
        .reduce((sum, t) => sum + t.amount, 0);
    
    // Simple projection: If you save this much monthly, in 10 years...
    const projected = assets * 1.12 * 10; // 12% returns

    return { totalAssets: assets, projected: projected };
};

export const calculateTaxStats = (transactions) => {
    // Find tax saving instruments
    const taxSection80C = transactions
        .filter(t => /ppf|elss|lic|epf|tuition/i.test(t.description))
        .reduce((sum, t) => sum + t.amount, 0);
    
    return { 
        deductions: taxSection80C, 
        taxableIncome: Math.max(0, 1000000 - taxSection80C) // Dummy base income
    };
};

export const detectAnomalies = (transactions) => {
  if (transactions.length < 5) return [];
  const debits = transactions.filter(t => t.type === 'debit');
  const amounts = debits.map(t => t.amount);
  const mean = amounts.reduce((a, b) => a + b, 0) / (amounts.length || 1);
  return debits.filter(t => t.amount > mean * 3 && t.amount > 1000).map(t => ({...t, reason: "High Spend"}));
};

export const calculateHealthScore = (transactions) => {
  if (!transactions.length) return { score: 0, grade: "F" };
  const income = transactions.filter(t => t.type === "credit").reduce((s, t) => s + t.amount, 0);
  const expense = transactions.filter(t => t.type === "debit").reduce((s, t) => s + t.amount, 0);
  
  // Prevent divide by zero
  const savingsRate = income > 0 ? ((income - expense) / income) * 100 : 0;
  
  // Cap score between 0 and 100
  let score = Math.max(0, Math.min(100, 30 + savingsRate));
  return { score: Math.round(score), grade: score > 80 ? 'A' : (score > 50 ? 'B' : 'C') };
};

export const generateInsights = () => ["Spending tracked successfully."];