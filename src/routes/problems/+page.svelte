<script lang="ts">
  import { onMount } from 'svelte';
  import type { Problem } from '@prisma/client';
  
  let problems: Problem[] = [];
  let isLoading = true;
  let filters = {
    status: '',
    industry: '',
    search: ''
  };
  let pagination = {
    total: 0,
    limit: 20,
    offset: 0
  };
  
  onMount(() => {
    fetchProblems();
  });
  
  async function fetchProblems() {
    isLoading = true;
    try {
      const params = new URLSearchParams();
      if (filters.status) params.append('status', filters.status);
      if (filters.industry) params.append('industry', filters.industry);
      if (filters.search) params.append('search', filters.search);
      params.append('limit', pagination.limit.toString());
      params.append('offset', pagination.offset.toString());
      
      const response = await fetch(`/api/problems?${params}`);
      const data = await response.json();
      
      if (data.success) {
        problems = data.data;
        if (data.pagination) {
          pagination.total = data.pagination.total;
        }
      }
    } catch (error) {
      console.error('Error fetching problems:', error);
    } finally {
      isLoading = false;
    }
  }
  
  function handleFilterChange() {
    pagination.offset = 0;
    fetchProblems();
  }
  
  function nextPage() {
    if (pagination.offset + pagination.limit < pagination.total) {
      pagination.offset += pagination.limit;
      fetchProblems();
    }
  }
  
  function prevPage() {
    if (pagination.offset > 0) {
      pagination.offset = Math.max(0, pagination.offset - pagination.limit);
      fetchProblems();
    }
  }
  
  function getStatusColor(status: string) {
    const colors = {
      'DRAFT': 'bg-gray-500',
      'ANALYZING': 'bg-blue-500',
      'READY': 'bg-green-500',
      'SOLVING': 'bg-yellow-500',
      'SOLVED': 'bg-green-600',
      'ARCHIVED': 'bg-gray-400'
    };
    return colors[status] || 'bg-gray-500';
  }
  
  function formatDate(date: string) {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }
  
  async function startWorkflow(problemId: string) {
    try {
      const response = await fetch('/api/workflows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ problemId })
      });
      
      const data = await response.json();
      if (data.success) {
        window.location.href = `/workflows/${data.data.sessionId}`;
      }
    } catch (error) {
      console.error('Error starting workflow:', error);
    }
  }
</script>

<svelte:head>
  <title>TRIZ Problems - Problem Management System</title>
</svelte:head>

<div class="container mx-auto px-4 py-8">
  <!-- Header -->
  <div class="mb-8">
    <div class="flex justify-between items-center">
      <div>
        <h1 class="text-4xl font-bold text-gray-900">Problems</h1>
        <p class="mt-2 text-gray-600">Manage and track your TRIZ problems</p>
      </div>
      <a href="/problems/new" class="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium">
        Submit New Problem
      </a>
    </div>
  </div>
  
  <!-- Filters -->
  <div class="bg-white rounded-lg shadow p-4 mb-6">
    <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
      <div>
        <label for="search" class="block text-sm font-medium text-gray-700 mb-1">Search</label>
        <input
          id="search"
          type="text"
          bind:value={filters.search}
          on:input={handleFilterChange}
          placeholder="Search problems..."
          class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
        />
      </div>
      
      <div>
        <label for="status" class="block text-sm font-medium text-gray-700 mb-1">Status</label>
        <select
          id="status"
          bind:value={filters.status}
          on:change={handleFilterChange}
          class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
        >
          <option value="">All Statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="ANALYZING">Analyzing</option>
          <option value="READY">Ready</option>
          <option value="SOLVING">Solving</option>
          <option value="SOLVED">Solved</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </div>
      
      <div>
        <label for="industry" class="block text-sm font-medium text-gray-700 mb-1">Industry</label>
        <select
          id="industry"
          bind:value={filters.industry}
          on:change={handleFilterChange}
          class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
        >
          <option value="">All Industries</option>
          <option value="Manufacturing">Manufacturing</option>
          <option value="Software">Software</option>
          <option value="Healthcare">Healthcare</option>
          <option value="Energy">Energy</option>
          <option value="Transportation">Transportation</option>
          <option value="Electronics">Electronics</option>
        </select>
      </div>
      
      <div class="flex items-end">
        <button
          on:click={() => { filters = { status: '', industry: '', search: '' }; handleFilterChange(); }}
          class="px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50"
        >
          Clear Filters
        </button>
      </div>
    </div>
  </div>
  
  <!-- Problems List -->
  {#if isLoading}
    <div class="bg-white rounded-lg shadow p-8">
      <div class="text-center text-gray-500">Loading problems...</div>
    </div>
  {:else if problems.length === 0}
    <div class="bg-white rounded-lg shadow p-8">
      <div class="text-center">
        <svg class="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
        </svg>
        <h3 class="mt-2 text-sm font-medium text-gray-900">No problems found</h3>
        <p class="mt-1 text-sm text-gray-500">Get started by creating a new problem.</p>
        <div class="mt-6">
          <a href="/problems/new" class="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
            Submit New Problem
          </a>
        </div>
      </div>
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
              Industry
            </th>
            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Status
            </th>
            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Solutions
            </th>
            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Created
            </th>
            <th class="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
              Actions
            </th>
          </tr>
        </thead>
        <tbody class="bg-white divide-y divide-gray-200">
          {#each problems as problem}
            <tr class="hover:bg-gray-50">
              <td class="px-6 py-4">
                <div>
                  <div class="text-sm font-medium text-gray-900">
                    <a href="/problems/{problem.id}" class="hover:text-blue-600">
                      {problem.title}
                    </a>
                  </div>
                  <div class="text-sm text-gray-500 line-clamp-1">
                    {problem.description}
                  </div>
                </div>
              </td>
              <td class="px-6 py-4 whitespace-nowrap">
                <div class="text-sm text-gray-900">{problem.industry || '-'}</div>
                {#if problem.domain}
                  <div class="text-sm text-gray-500">{problem.domain}</div>
                {/if}
              </td>
              <td class="px-6 py-4 whitespace-nowrap">
                <span class={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full text-white ${getStatusColor(problem.status)}`}>
                  {problem.status}
                </span>
              </td>
              <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                {problem.solutions?.length || 0}
              </td>
              <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                {formatDate(problem.createdAt)}
              </td>
              <td class="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                <div class="flex justify-end gap-2">
                  <a href="/problems/{problem.id}" class="text-blue-600 hover:text-blue-900">
                    View
                  </a>
                  {#if problem.status === 'DRAFT' || problem.status === 'READY'}
                    <button
                      on:click={() => startWorkflow(problem.id)}
                      class="text-green-600 hover:text-green-900"
                    >
                      Solve
                    </button>
                  {/if}
                </div>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
      
      <!-- Pagination -->
      {#if pagination.total > pagination.limit}
        <div class="bg-gray-50 px-6 py-3 flex items-center justify-between">
          <div class="text-sm text-gray-700">
            Showing {pagination.offset + 1} to {Math.min(pagination.offset + pagination.limit, pagination.total)} of {pagination.total} results
          </div>
          <div class="flex gap-2">
            <button
              on:click={prevPage}
              disabled={pagination.offset === 0}
              class="px-3 py-1 border border-gray-300 rounded text-sm {pagination.offset === 0 ? 'bg-gray-100 text-gray-400' : 'bg-white hover:bg-gray-50'}"
            >
              Previous
            </button>
            <button
              on:click={nextPage}
              disabled={pagination.offset + pagination.limit >= pagination.total}
              class="px-3 py-1 border border-gray-300 rounded text-sm {pagination.offset + pagination.limit >= pagination.total ? 'bg-gray-100 text-gray-400' : 'bg-white hover:bg-gray-50'}"
            >
              Next
            </button>
          </div>
        </div>
      {/if}
    </div>
  {/if}
</div>

<style>
  .line-clamp-1 {
    display: -webkit-box;
    -webkit-line-clamp: 1;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
</style>