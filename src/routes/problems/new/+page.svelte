<script lang="ts">
  import { goto } from '$app/navigation';
  
  let title = '';
  let description = '';
  let industry = '';
  let domain = '';
  let isSubmitting = false;
  let error = '';
  let showWorkflow = false;
  let workflowStatus = '';
  
  async function handleSubmit() {
    if (!title || !description) {
      error = 'Title and description are required';
      return;
    }
    
    isSubmitting = true;
    error = '';
    
    try {
      // Create problem
      const problemResponse = await fetch('/api/problems', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description, industry, domain })
      });
      
      const problemData = await problemResponse.json();
      
      if (!problemData.success) {
        throw new Error(problemData.error || 'Failed to create problem');
      }
      
      // Start workflow
      showWorkflow = true;
      workflowStatus = 'Starting TRIZ analysis...';
      
      const workflowResponse = await fetch('/api/workflow/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          problemId: problemData.data.id,
          immediate: false
        })
      });
      
      const workflowData = await workflowResponse.json();
      
      if (workflowData.success) {
        workflowStatus = 'Analysis started successfully!';
        setTimeout(() => {
          goto(`/problems/${problemData.data.id}`);
        }, 2000);
      }
    } catch (err) {
      error = err.message || 'Something went wrong';
      showWorkflow = false;
    } finally {
      isSubmitting = false;
    }
  }
  
  const industryOptions = [
    'Mechanical Engineering',
    'Electrical Engineering',
    'Chemical Engineering',
    'Software Engineering',
    'Civil Engineering',
    'Aerospace',
    'Automotive',
    'Healthcare',
    'Manufacturing',
    'Energy',
    'Other'
  ];
  
  const domainOptions = [
    'Mechanical',
    'Electrical',
    'Chemical',
    'Thermal',
    'Software',
    'Materials',
    'Process',
    'System',
    'Other'
  ];
</script>

<div class="max-w-4xl mx-auto space-y-8">
  <!-- Header -->
  <div>
    <h1 class="text-4xl font-bold text-cyan">Define New Problem</h1>
    <p class="mt-2 text-soft-blue/80">Describe your technical problem and let TRIZ Agent find innovative solutions</p>
  </div>

  {#if !showWorkflow}
    <!-- Problem Form -->
    <form on:submit|preventDefault={handleSubmit} class="card-dark space-y-6">
      {#if error}
        <div class="bg-alert-red/20 border border-alert-red/50 rounded-lg p-4 text-alert-red">
          {error}
        </div>
      {/if}
      
      <div>
        <label for="title" class="block text-sm font-medium text-cyan mb-2">
          Problem Title *
        </label>
        <input
          id="title"
          type="text"
          bind:value={title}
          class="input w-full"
          placeholder="Brief title for your problem"
          disabled={isSubmitting}
        />
      </div>
      
      <div>
        <label for="description" class="block text-sm font-medium text-cyan mb-2">
          Problem Description *
        </label>
        <textarea
          id="description"
          bind:value={description}
          class="textarea w-full h-32"
          placeholder="Describe the technical problem you're trying to solve. Include current limitations, desired outcomes, and any constraints."
          disabled={isSubmitting}
        />
      </div>
      
      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label for="industry" class="block text-sm font-medium text-cyan mb-2">
            Industry
          </label>
          <select
            id="industry"
            bind:value={industry}
            class="select w-full"
            disabled={isSubmitting}
          >
            <option value="">Select industry...</option>
            {#each industryOptions as option}
              <option value={option}>{option}</option>
            {/each}
          </select>
        </div>
        
        <div>
          <label for="domain" class="block text-sm font-medium text-cyan mb-2">
            Technical Domain
          </label>
          <select
            id="domain"
            bind:value={domain}
            class="select w-full"
            disabled={isSubmitting}
          >
            <option value="">Select domain...</option>
            {#each domainOptions as option}
              <option value={option}>{option}</option>
            {/each}
          </select>
        </div>
      </div>
      
      <div class="flex justify-end space-x-4">
        <a href="/" class="px-6 py-2 text-soft-blue hover:text-cyan transition-colors">
          Cancel
        </a>
        <button
          type="submit"
          class="btn-primary"
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Creating...' : 'Start TRIZ Analysis'}
        </button>
      </div>
    </form>
  {:else}
    <!-- Workflow Status -->
    <div class="card-dark">
      <div class="flex items-center justify-center py-12">
        <div class="text-center space-y-4">
          <div class="inline-flex items-center justify-center w-16 h-16 rounded-full bg-cyan/20">
            <svg class="w-8 h-8 text-cyan animate-spin" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
          </div>
          <h2 class="text-2xl font-semibold text-cyan">TRIZ Analysis in Progress</h2>
          <p class="text-soft-blue/80">{workflowStatus}</p>
          <div class="text-sm text-soft-blue/60">
            The AI agents are analyzing your problem through the TRIZ methodology...
          </div>
        </div>
      </div>
    </div>
  {/if}

  <!-- TRIZ Process Info -->
  <div class="card-dark">
    <h2 class="text-xl font-semibold text-cyan mb-4">What happens next?</h2>
    <div class="space-y-3 text-soft-blue/80">
      <div class="flex items-start">
        <span class="text-cyan mr-3">1.</span>
        <div>
          <strong>Problem Analysis:</strong> AI agents will analyze your problem to identify key functions and components
        </div>
      </div>
      <div class="flex items-start">
        <span class="text-cyan mr-3">2.</span>
        <div>
          <strong>Contradiction Identification:</strong> The system will identify technical and physical contradictions
        </div>
      </div>
      <div class="flex items-start">
        <span class="text-cyan mr-3">3.</span>
        <div>
          <strong>Principle Selection:</strong> TRIZ principles will be matched to your specific problem
        </div>
      </div>
      <div class="flex items-start">
        <span class="text-cyan mr-3">4.</span>
        <div>
          <strong>Solution Generation:</strong> Multiple innovative solutions will be generated and evaluated
        </div>
      </div>
      <div class="flex items-start">
        <span class="text-cyan mr-3">5.</span>
        <div>
          <strong>Cross-Industry Search:</strong> Similar solutions from other industries will be identified
        </div>
      </div>
    </div>
  </div>
</div>