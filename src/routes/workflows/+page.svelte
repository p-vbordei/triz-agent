<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { wsClient, subscribeToWorkflow } from '$lib/websocket/websocket-client';
  import type { WorkflowSession } from '@prisma/client';
  
  let workflows: WorkflowSession[] = [];
  let activeWorkflows: WorkflowSession[] = [];
  let isLoading = true;
  let unsubscribe: (() => void) | null = null;
  
  onMount(async () => {
    // Connect WebSocket
    await wsClient.connect();
    
    // Fetch workflows
    await fetchWorkflows();
    
    // Subscribe to workflow updates
    wsClient.on('workflow:started', handleWorkflowUpdate);
    wsClient.on('workflow:completed', handleWorkflowUpdate);
    wsClient.on('workflow:failed', handleWorkflowUpdate);
  });
  
  onDestroy(() => {
    if (unsubscribe) unsubscribe();
    wsClient.disconnect();
  });
  
  async function fetchWorkflows() {
    isLoading = true;
    try {
      const [allResponse, activeResponse] = await Promise.all([
        fetch('/api/workflows?limit=50'),
        fetch('/api/workflows?status=IN_PROGRESS')
      ]);
      
      const allData = await allResponse.json();
      const activeData = await activeResponse.json();
      
      if (allData.success) {
        workflows = allData.data;
      }
      
      if (activeData.success) {
        activeWorkflows = activeData.data;
      }
    } catch (error) {
      console.error('Error fetching workflows:', error);
    } finally {
      isLoading = false;
    }
  }
  
  function handleWorkflowUpdate(message: any) {
    // Refresh workflows when updates occur
    fetchWorkflows();
  }
  
  function getStatusColor(status: string) {
    const colors = {
      'IN_PROGRESS': 'bg-blue-500',
      'PAUSED': 'bg-yellow-500',
      'COMPLETED': 'bg-green-500',
      'FAILED': 'bg-red-500',
      'CANCELLED': 'bg-gray-500'
    };
    return colors[status] || 'bg-gray-500';
  }
  
  function getStageProgress(session: WorkflowSession) {
    const stages = [
      'problem_definition',
      'function_analysis',
      'contradiction_identification',
      'parameter_mapping',
      'principle_selection',
      'solution_generation',
      'cross_industry_search',
      'feasibility_analysis',
      'implementation_planning'
    ];
    
    const currentIndex = stages.indexOf(session.currentStage) + 1;
    return {
      current: currentIndex,
      total: stages.length,
      percentage: (currentIndex / stages.length) * 100
    };
  }
  
  function formatDuration(start: string, end?: string) {
    const startTime = new Date(start).getTime();
    const endTime = end ? new Date(end).getTime() : Date.now();
    const duration = endTime - startTime;
    
    const hours = Math.floor(duration / 3600000);
    const minutes = Math.floor((duration % 3600000) / 60000);
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  }
  
  async function pauseWorkflow(sessionId: string) {
    try {
      const response = await fetch(`/api/workflows/${sessionId}/pause`, {
        method: 'POST'
      });
      
      if (response.ok) {
        await fetchWorkflows();
      }
    } catch (error) {
      console.error('Error pausing workflow:', error);
    }
  }
  
  async function resumeWorkflow(sessionId: string) {
    try {
      const response = await fetch(`/api/workflows/${sessionId}/resume`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ humanInput: {} })
      });
      
      if (response.ok) {
        await fetchWorkflows();
      }
    } catch (error) {
      console.error('Error resuming workflow:', error);
    }
  }
  
  async function cancelWorkflow(sessionId: string) {
    if (!confirm('Are you sure you want to cancel this workflow?')) return;
    
    try {
      const response = await fetch(`/api/workflows/${sessionId}/cancel`, {
        method: 'POST'
      });
      
      if (response.ok) {
        await fetchWorkflows();
      }
    } catch (error) {
      console.error('Error cancelling workflow:', error);
    }
  }
</script>

<div class="container mx-auto px-4 py-8">
  <!-- Header -->
  <div class="mb-8">
    <h1 class="text-4xl font-bold text-gray-900">Workflows</h1>
    <p class="mt-2 text-gray-600">Monitor and manage TRIZ problem-solving workflows</p>
  </div>
  
  <!-- Active Workflows -->
  {#if activeWorkflows.length > 0}
    <div class="mb-8">
      <h2 class="text-2xl font-semibold text-gray-900 mb-4">Active Workflows</h2>
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {#each activeWorkflows as workflow}
          <div class="bg-white rounded-lg shadow-lg p-6">
            <div class="flex justify-between items-start mb-4">
              <div>
                <h3 class="text-lg font-semibold text-gray-900">
                  {workflow.problem?.title || 'Unknown Problem'}
                </h3>
                <p class="text-sm text-gray-500 mt-1">
                  Session: {workflow.id.slice(0, 8)}...
                </p>
              </div>
              <span class={`px-3 py-1 text-xs font-medium rounded-full text-white ${getStatusColor(workflow.status)}`}>
                {workflow.status}
              </span>
            </div>
            
            <!-- Progress Bar -->
            <div class="mb-4">
              <div class="flex justify-between text-sm text-gray-600 mb-1">
                <span>Stage: {workflow.currentStage?.replace(/_/g, ' ')}</span>
                <span>{getStageProgress(workflow).current}/{getStageProgress(workflow).total}</span>
              </div>
              <div class="w-full bg-gray-200 rounded-full h-2">
                <div 
                  class="bg-blue-600 h-2 rounded-full transition-all duration-300"
                  style="width: {getStageProgress(workflow).percentage}%"
                ></div>
              </div>
            </div>
            
            <!-- Actions -->
            <div class="flex gap-2">
              <a 
                href="/workflows/{workflow.id}"
                class="px-3 py-1 text-sm bg-blue-100 text-blue-700 rounded hover:bg-blue-200"
              >
                View Details
              </a>
              {#if workflow.status === 'IN_PROGRESS'}
                <button
                  on:click={() => pauseWorkflow(workflow.id)}
                  class="px-3 py-1 text-sm bg-yellow-100 text-yellow-700 rounded hover:bg-yellow-200"
                >
                  Pause
                </button>
              {:else if workflow.status === 'PAUSED'}
                <button
                  on:click={() => resumeWorkflow(workflow.id)}
                  class="px-3 py-1 text-sm bg-green-100 text-green-700 rounded hover:bg-green-200"
                >
                  Resume
                </button>
              {/if}
              <button
                on:click={() => cancelWorkflow(workflow.id)}
                class="px-3 py-1 text-sm bg-red-100 text-red-700 rounded hover:bg-red-200"
              >
                Cancel
              </button>
            </div>
            
            <!-- Metadata -->
            <div class="mt-4 pt-4 border-t border-gray-200 text-sm text-gray-500">
              <div class="flex justify-between">
                <span>Started: {new Date(workflow.startedAt).toLocaleString()}</span>
                <span>Duration: {formatDuration(workflow.startedAt, workflow.completedAt)}</span>
              </div>
            </div>
          </div>
        {/each}
      </div>
    </div>
  {/if}
  
  <!-- All Workflows -->
  <div>
    <h2 class="text-2xl font-semibold text-gray-900 mb-4">Workflow History</h2>
    
    {#if isLoading}
      <div class="bg-white rounded-lg shadow p-8">
        <div class="text-center text-gray-500">Loading workflows...</div>
      </div>
    {:else if workflows.length === 0}
      <div class="bg-white rounded-lg shadow p-8">
        <div class="text-center text-gray-500">No workflows found</div>
      </div>
    {:else}
      <div class="bg-white rounded-lg shadow overflow-hidden">
        <table class="min-w-full divide-y divide-gray-200">
          <thead class="bg-gray-50">
            <tr>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Problem
              </th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Current Stage
              </th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Started
              </th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Duration
              </th>
              <th class="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody class="bg-white divide-y divide-gray-200">
            {#each workflows as workflow}
              <tr class="hover:bg-gray-50">
                <td class="px-6 py-4">
                  <div class="text-sm font-medium text-gray-900">
                    {workflow.problem?.title || 'Unknown'}
                  </div>
                  <div class="text-sm text-gray-500">
                    {workflow.id.slice(0, 8)}...
                  </div>
                </td>
                <td class="px-6 py-4 whitespace-nowrap">
                  <span class={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full text-white ${getStatusColor(workflow.status)}`}>
                    {workflow.status}
                  </span>
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {workflow.currentStage?.replace(/_/g, ' ')}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {new Date(workflow.startedAt).toLocaleDateString()}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {formatDuration(workflow.startedAt, workflow.completedAt)}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  <a href="/workflows/{workflow.id}" class="text-blue-600 hover:text-blue-900">
                    View
                  </a>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </div>
</div>