export const CATEGORIES = ["Big tech", "India product", "Fintech & payments", "Enterprise & SaaS", "Infra & dev tools", "Banks & services"] as const;
export type Category = (typeof CATEGORIES)[number];
export interface Company { name: string; url: string; cat: string; custom?: boolean }

const c = (cat: Category, rows: [string, string][]): Company[] => rows.map(([name, url]) => ({ name, url, cat }));

/** Careers landing pages of employers that hire SDEs in India. Links are each company's own site. */
export const COMPANIES: Company[] = [
  ...c("Big tech", [
    ["Google", "https://www.google.com/about/careers/applications/jobs/results/?location=India"],
    ["Microsoft", "https://jobs.careers.microsoft.com/global/en/search?lc=India"],
    ["Amazon", "https://www.amazon.jobs/en/search?base_query=software+development+engineer&loc_query=India"],
    ["Apple", "https://jobs.apple.com/en-in/search"],
    ["Adobe", "https://careers.adobe.com/"],
    ["Atlassian", "https://www.atlassian.com/company/careers/all-jobs"],
    ["Uber", "https://www.uber.com/in/en/careers/"],
    ["Nvidia", "https://nvidia.wd5.myworkdayjobs.com/NVIDIAExternalCareerSite"],
    ["Intuit", "https://jobs.intuit.com/"],
  ]),
  ...c("India product", [
    ["Flipkart", "https://www.flipkartcareers.com/"],
    ["Swiggy", "https://careers.swiggy.com/"],
    ["Zomato", "https://www.zomato.com/careers"],
    ["Meesho", "https://www.meesho.io/jobs"],
    ["Zepto", "https://www.zeptonow.com/careers"],
    ["Zoho", "https://www.zoho.com/careers/"],
    ["Freshworks", "https://www.freshworks.com/company/careers/"],
    ["Postman", "https://www.postman.com/company/careers/"],
    ["BrowserStack", "https://www.browserstack.com/careers"],
  ]),
  ...c("Fintech & payments", [
    ["Razorpay", "https://razorpay.com/jobs/"],
    ["PhonePe", "https://www.phonepe.com/careers/"],
    ["CRED", "https://careers.cred.club/"],
    ["Groww", "https://groww.in/careers"],
    ["Paytm", "https://paytm.com/careers"],
    ["Stripe", "https://stripe.com/jobs"],
    ["Coinbase", "https://www.coinbase.com/careers"],
    ["Mastercard", "https://careers.mastercard.com/"],
    ["Visa", "https://corporate.visa.com/en/jobs"],
  ]),
  ...c("Enterprise & SaaS", [
    ["Salesforce", "https://careers.salesforce.com/en/jobs/?location=India"],
    ["Oracle", "https://careers.oracle.com/"],
    ["SAP", "https://jobs.sap.com/"],
    ["Cisco", "https://jobs.cisco.com/"],
    ["Qualcomm", "https://www.qualcomm.com/company/careers"],
    ["Okta", "https://www.okta.com/company/careers/"],
    ["Zscaler", "https://www.zscaler.com/careers"],
    ["IBM", "https://www.ibm.com/in-en/careers"],
    ["Rippling", "https://www.rippling.com/careers"],
  ]),
  ...c("Infra & dev tools", [
    ["Databricks", "https://www.databricks.com/company/careers"],
    ["Cloudflare", "https://www.cloudflare.com/careers/jobs/"],
    ["Rubrik", "https://www.rubrik.com/company/careers"],
    ["Anthropic", "https://www.anthropic.com/careers"],
  ]),
  ...c("Banks & services", [
    ["Walmart Global Tech", "https://careers.walmart.com/"],
    ["Goldman Sachs", "https://www.goldmansachs.com/careers/"],
    ["JPMorgan Chase", "https://careers.jpmorgan.com/"],
    ["Honeywell", "https://www.honeywell.com/in/en/careers"],
  ]),
];
