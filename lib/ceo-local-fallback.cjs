'use strict';

function count(value) {
  return Number.isFinite(Number(value)) && Number(value) >= 0 ? Math.floor(Number(value)) : 0;
}

function buildLocalContextReply(context = {}) {
  const catalog = context.catalog || {};
  const networks = Array.isArray(context.affiliateNetworks) ? context.affiliateNetworks : [];
  const approvedNetworks = networks.filter(item => item?.status === 'approved' && item?.enabled === true).length;
  const commissions = context.commissions || {};
  const approvals = Array.isArray(context.pendingOwnerApprovals) ? context.pendingOwnerApprovals.length : 0;
  const tasks = Array.isArray(context.recentAgentTasks) ? context.recentAgentTasks : [];
  const queued = tasks.filter(item => item?.status === 'queued').length;
  const failed = tasks.filter(item => item?.status === 'failed').length;\n  const approvedUsd = Number.isFinite(Number(commissions.approvedUsd)) ? Math.max(0, Number(commissions.approvedUsd)).toFixed(2) : '0.00';

  return [
    'এই মুহূর্তে Gemini বা configured free AI provider উত্তর দিচ্ছে না। তাই শুধু যাচাই করা dashboard data থেকে সংক্ষিপ্ত status দিচ্ছি।',
    'Catalog: ' + count(catalog.total) + 'টি পণ্য; প্রকাশিত ' + count(catalog.published) + 'টি।',
    'Affiliate: ' + approvedNetworks + 'টি approved ও enabled network; ' + count(context.trackedClicks) + 'টি tracked click; ' + count(commissions.approved) + 'টি approved conversion; recorded approved USD commission $' + approvedUsd + '.',
    'Owner approval অপেক্ষায় ' + approvals + 'টি কাজ; সাম্প্রতিক task list-এ queued ' + queued + 'টি এবং failed ' + failed + 'টি।',
    'এটি read-only fallback: কোনো পণ্য প্রকাশ, account application, external message বা payment action করা হয়নি।'
  ].join(' ');
}

module.exports = { buildLocalContextReply };
