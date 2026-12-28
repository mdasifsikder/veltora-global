function resolveAgentId(taskAgent, command, options = {}) {
  const configuredAgentIds = options.configuredAgentIds || new Set();
  const value = String(command || '').toLowerCase();
  if (taskAgent !== 'ceo-orchestrator' && configuredAgentIds.has(taskAgent)) return taskAgent;

  if (/(business intelligence|business analysis|business strategy|business assistant|business dashboard|business data|business report|ব্যবসা বিশ্লেষণ|ব্যবসার বিশ্লেষণ|ব্যবসার ডাটা|ব্যবসার তথ্য|ব্যবসা দাঁড় করানো|ব্যবসা দাঁড় করানো|বিজনেস অ্যানালাইসিস|বিজনেস এনালাইসিস|বিজনেস অ্যাসিস্ট্যান্ট)/i.test(value)) return 'business-intelligence-agent';
  if (/(delegate|delegation|coordinate|orchestrate|assign tasks|specialist handoff|team coordination|কাজ ভাগ|দায়িত্ব ভাগ|দায়িত্ব ভাগ|সমন্বয়|সমন্বয়|এজেন্টদের কাজ)/i.test(value)) return 'ceo-orchestrator';
  if (options.mentionsSocialPlatform && options.requestsSocialAccount) return 'social-agent';
  if (/(implement|implementation|build|develop|code|bug|fix|deploy|কোড|বাগ|ফিক্স|ডেভেলপ|ইমপ্লিমেন্ট|ডেপ্লয়)/i.test(value)) return 'developer-agent';
  if (/(security|permission|privacy|rls|নিরাপত্তা|অনুমতি|প্রাইভেসি)/i.test(value)) return 'security-auditor';
  if (/(affiliate partner|brand partnership|advertiser|brand|merchant program|affiliate program|network application|recruitment|partner recruitment|ব্র্যান্ড|অ্যাডভার্টাইজার|কোম্পানি|নেটওয়ার্ক আবেদন|অ্যাফিলিয়েট প্রোগ্রাম)/i.test(value)) return 'market-research';
  if (/(consumer psychology|buyer psychology|customer psychology|behavioural marketing|behavioral marketing|audience insight|ক্রেতার মনস্তত্ত্ব|মানুষের মনস্তত্ত্ব|ভোক্তার আচরণ|ক্রেতার আচরণ)/i.test(value)) return 'consumer-psychology-agent';
  if (/(content draft|write content|blog draft|product copy|কনটেন্ট|ব্লগ|লেখা তৈরি)/i.test(value)) return 'content-agent';
  if (/(traffic[- ]growth|qualified traffic|visitor acquisition|organic traffic acquisition|site traffic|website traffic|traffic to (the )?(site|website)|traffic for (the )?(site|website)|bring traffic|drive traffic|attract traffic|visitors|ভিজিটর|সাইটে ট্রাফিক)/i.test(value)) return 'traffic-growth';
  if (/(marketing|campaign|seo|social|growth|traffic|organic|লোকালাইজ|মার্কেটিং|ট্রাফিক|এসইও|প্রচার)/i.test(value)) return 'marketing-agent';
  if (/(product research|research products|product opportunities|find products|product|catalog|availability|shipping|delivery|country|countries|market|region|দেশ|পণ্য|ক্যাটালগ|শিপিং|ডেলিভারি|দেশভিত্তিক|বাজার)/i.test(value)) return 'product-research';
  if (/(affiliate|tracking link|deep link|link audit|link check|অ্যাফিলিয়েট লিংক|ট্র্যাকিং লিংক)/i.test(value)) return 'affiliate-auditor';
  if (/(catalog report|product inventory|product report|ক্যাটালগ রিপোর্ট|পণ্যের তালিকা)/i.test(value)) return 'catalog-manager';
  if (/(click|analytics|performance report|ক্লিক|অ্যানালিটিক্স|পারফরম্যান্স)/i.test(value)) return 'analytics-agent';
  return 'ceo-orchestrator';
}

module.exports = { resolveAgentId };
