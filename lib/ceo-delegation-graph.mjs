import { Annotation, END, START, StateGraph } from '@langchain/langgraph';
import ceoDelegation from './ceo-delegation.cjs';

const { buildCeoDelegationPlan } = ceoDelegation;

const WorkflowState = Annotation.Root({
  command: Annotation({ reducer: (_current, next) => next, default: () => '' }),
  agentSettings: Annotation({ reducer: (_current, next) => next, default: () => [] }),
  plan: Annotation({ reducer: (_current, next) => next, default: () => [] }),
  readyPlan: Annotation({ reducer: (_current, next) => next, default: () => [] }),
});

const plannerNode = ({ command }) => ({
  plan: buildCeoDelegationPlan(String(command || '')),
});

const readinessGateNode = ({ plan, agentSettings }) => {
  const settingsById = new Map(
    (Array.isArray(agentSettings) ? agentSettings : []).map((setting) => [
      setting.agentId,
      setting,
    ]),
  );

  return {
    readyPlan: (Array.isArray(plan) ? plan : []).filter((handoff) => {
      const setting = settingsById.get(handoff.agentId);
      return setting?.enabled === true && setting?.integration_status === 'ready';
    }),
  };
};

const ceoDelegationGraph = new StateGraph(WorkflowState)
  .addNode('plan_specialist_work', plannerNode)
  .addNode('apply_readiness_gate', readinessGateNode)
  .addEdge(START, 'plan_specialist_work')
  .addEdge('plan_specialist_work', 'apply_readiness_gate')
  .addEdge('apply_readiness_gate', END)
  .compile();

export async function runCeoDelegationWorkflow(command, agentSettings) {
  return ceoDelegationGraph.invoke({
    command: String(command || ''),
    agentSettings: Array.isArray(agentSettings) ? agentSettings : [],
  });
}
