<script lang="ts">
  import { onMount } from 'svelte';
  
  let stats = {
    problems: 0,
    solutions: 0,
    principles: 40,
    activeSessions: 0
  };
  
  let recentProblems = [];
  let isLoading = true;
  
  onMount(async () => {
    try {
      // Fetch problems
      const response = await fetch('/api/problems?take=5');
      const data = await response.json();
      
      if (data.success) {
        recentProblems = data.data;
        stats.problems = data.data.length;
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      isLoading = false;
    }
  });
</script>

<div class="space-y-8">
  <!-- Header -->
  <div>
    <h1 class="text-4xl font-bold text-cyan">TRIZ Innovation Dashboard</h1>
    <p class="mt-2 text-soft-blue/80">Systematic innovation through AI-powered problem solving</p>
  </div>

  <!-- Stats Grid -->
  <div class="grid grid-cols-1 md:grid-cols-4 gap-6">
    <div class="card-dark">
      <div class="text-3xl font-bold text-cyan">{stats.problems}</div>
      <div class="text-soft-blue/70 mt-1">Active Problems</div>
    </div>
    <div class="card-dark">
      <div class="text-3xl font-bold text-cyan">{stats.solutions}</div>
      <div class="text-soft-blue/70 mt-1">Generated Solutions</div>
    </div>
    <div class="card-dark">
      <div class="text-3xl font-bold text-cyan">{stats.principles}</div>
      <div class="text-soft-blue/70 mt-1">TRIZ Principles</div>
    </div>
    <div class="card-dark">
      <div class="text-3xl font-bold text-cyan">{stats.activeSessions}</div>
      <div class="text-soft-blue/70 mt-1">Active Sessions</div>
    </div>
  </div>

  <!-- Quick Actions -->
  <div class="card-dark">
    <h2 class="text-2xl font-semibold text-cyan mb-4">Quick Actions</h2>
    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
      <a href="/problems/new" class="btn-primary text-center">
        New Problem
      </a>
      <button class="btn-primary" disabled>
        Start Analysis
      </button>
      <a href="/knowledge" class="btn-primary text-center">
        Browse Knowledge
      </a>
    </div>
  </div>

  <!-- Recent Problems -->
  <div class="card-dark">
    <h2 class="text-2xl font-semibold text-cyan mb-4">Recent Problems</h2>
    {#if isLoading}
      <div class="text-soft-blue/70">Loading...</div>
    {:else if recentProblems.length === 0}
      <div class="text-soft-blue/70">No problems yet. Create your first problem to get started.</div>
    {:else}
      <div class="space-y-4">
        {#each recentProblems as problem}
          <div class="border border-soft-blue/20 rounded-lg p-4 hover:border-cyan/50 transition-colors">
            <div class="flex justify-between items-start">
              <div>
                <h3 class="text-lg font-medium text-soft-blue">{problem.title}</h3>
                <p class="text-soft-blue/70 mt-1 line-clamp-2">{problem.description}</p>
                <div class="flex gap-4 mt-2">
                  {#if problem.industry}
                    <span class="text-sm text-cyan/70">Industry: {problem.industry}</span>
                  {/if}
                  {#if problem.domain}
                    <span class="text-sm text-cyan/70">Domain: {problem.domain}</span>
                  {/if}
                </div>
              </div>
              <span class="text-xs px-2 py-1 rounded-full bg-teal-dark/50 text-soft-blue/70">
                {problem.status}
              </span>
            </div>
          </div>
        {/each}
      </div>
    {/if}
  </div>

  <!-- Workflow Visualization -->
  <div class="card-dark">
    <h2 class="text-2xl font-semibold text-cyan mb-4">TRIZ Workflow</h2>
    <div class="flex flex-wrap gap-2">
      {#each ['Problem Definition', 'Function Analysis', 'Contradiction Identification', 'Parameter Mapping', 'Principle Selection', 'Solution Generation', 'Cross-Industry Search', 'Feasibility Analysis', 'Implementation Planning'] as stage, i}
        <div class="px-3 py-1 rounded-full bg-teal-dark/50 text-soft-blue/70 text-sm">
          {i + 1}. {stage}
        </div>
      {/each}
    </div>
  </div>
</div>

<style>
  .line-clamp-2 {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
</style>