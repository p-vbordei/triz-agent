<script>
  import { onMount } from 'svelte';
  
  let query = '';
  let collection = 'principles';
  let searchResults = [];
  let isSearching = false;
  let error = null;
  let threshold = 0.3;
  
  const collections = [
    { value: 'principles', label: 'TRIZ Principles' },
    { value: 'parameters', label: 'Engineering Parameters' },
    { value: 'materials', label: 'Materials' },
    { value: 'solutions', label: 'Solutions' },
    { value: 'patents', label: 'Patents' },
    { value: 'books', label: 'Technical Books' }
  ];
  
  async function performSearch() {
    if (!query.trim()) return;
    
    isSearching = true;
    error = null;
    
    try {
      const response = await fetch(`/api/search?q=${encodeURIComponent(query)}&collection=${collection}&threshold=${threshold}`);
      const data = await response.json();
      
      if (data.success) {
        searchResults = data.data;
      } else {
        error = data.error;
      }
    } catch (err) {
      error = 'Failed to perform search';
      console.error('Search error:', err);
    } finally {
      isSearching = false;
    }
  }
  
  function handleKeypress(event) {
    if (event.key === 'Enter') {
      performSearch();
    }
  }
  
  function getScoreColor(score) {
    if (score > 0.7) return 'text-green-400';
    if (score > 0.5) return 'text-cyan';
    return 'text-soft-blue';
  }
  
  function formatScore(score) {
    return (score * 100).toFixed(1) + '%';
  }
</script>

<svelte:head>
  <title>TRIZ Search - Vector Search System</title>
</svelte:head>

<div class="space-y-6">
  <!-- Header -->
  <div>
    <h1 class="text-4xl font-bold text-cyan">Knowledge Search</h1>
    <p class="mt-2 text-soft-blue/80">Search through TRIZ principles, materials, and technical knowledge</p>
  </div>
  
  <!-- Search Interface -->
  <div class="card-dark">
    <div class="space-y-4">
      <!-- Search Input -->
      <div>
        <label class="block text-soft-blue mb-2">Search Query</label>
        <input
          type="text"
          bind:value={query}
          on:keypress={handleKeypress}
          placeholder="Enter your search query..."
          class="w-full px-4 py-2 bg-teal-dark/50 border border-soft-blue/30 rounded-lg text-soft-blue placeholder-soft-blue/50 focus:outline-none focus:border-cyan"
        />
      </div>
      
      <!-- Options Row -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <!-- Collection Selector -->
        <div>
          <label class="block text-soft-blue mb-2 text-sm">Collection</label>
          <select
            bind:value={collection}
            class="w-full px-3 py-2 bg-teal-dark/50 border border-soft-blue/30 rounded-lg text-soft-blue focus:outline-none focus:border-cyan"
          >
            {#each collections as col}
              <option value={col.value}>{col.label}</option>
            {/each}
          </select>
        </div>
        
        <!-- Threshold Slider -->
        <div>
          <label class="block text-soft-blue mb-2 text-sm">
            Similarity Threshold: {formatScore(threshold)}
          </label>
          <input
            type="range"
            bind:value={threshold}
            min="0.1"
            max="0.9"
            step="0.1"
            class="w-full"
          />
        </div>
        
        <!-- Search Button -->
        <div class="flex items-end">
          <button
            on:click={performSearch}
            disabled={isSearching || !query.trim()}
            class="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSearching ? 'Searching...' : 'Search'}
          </button>
        </div>
      </div>
    </div>
  </div>
  
  <!-- Error Message -->
  {#if error}
    <div class="bg-red-900/20 border border-red-500/50 rounded-lg p-4">
      <p class="text-red-400">{error}</p>
    </div>
  {/if}
  
  <!-- Search Results -->
  {#if searchResults.length > 0}
    <div class="card-dark">
      <h2 class="text-2xl font-semibold text-cyan mb-4">
        Search Results ({searchResults.length})
      </h2>
      
      <div class="space-y-4">
        {#each searchResults as result}
          <div class="border border-soft-blue/20 rounded-lg p-4 hover:border-cyan/50 transition-colors">
            <div class="flex justify-between items-start mb-2">
              <div class="flex-1">
                <h3 class="text-lg font-medium text-soft-blue">
                  {result.metadata?.name || `Document ${result.id}`}
                </h3>
                {#if result.metadata?.description}
                  <p class="text-soft-blue/70 mt-1">{result.metadata.description}</p>
                {/if}
              </div>
              <div class="ml-4 text-right">
                <div class={`text-lg font-semibold ${getScoreColor(result.score)}`}>
                  {formatScore(result.score)}
                </div>
                <div class="text-xs text-soft-blue/50">similarity</div>
              </div>
            </div>
            
            <!-- Metadata -->
            {#if result.metadata}
              <div class="flex flex-wrap gap-2 mt-3">
                {#each Object.entries(result.metadata) as [key, value]}
                  {#if key !== 'name' && key !== 'description'}
                    <span class="text-xs px-2 py-1 rounded-full bg-teal-dark/50 text-soft-blue/70">
                      {key}: {value}
                    </span>
                  {/if}
                {/each}
              </div>
            {/if}
            
            <!-- Actions -->
            <div class="mt-3 flex gap-2">
              <button class="text-cyan hover:text-soft-blue text-sm">
                View Details →
              </button>
              {#if collection === 'principles'}
                <button class="text-cyan hover:text-soft-blue text-sm">
                  Apply Principle →
                </button>
              {/if}
            </div>
          </div>
        {/each}
      </div>
    </div>
  {:else if !isSearching && query}
    <div class="card-dark">
      <p class="text-soft-blue/70">No results found. Try adjusting your search query or lowering the similarity threshold.</p>
    </div>
  {/if}
  
  <!-- Search Statistics -->
  {#if searchResults.length > 0}
    <div class="card-dark">
      <h3 class="text-lg font-medium text-cyan mb-2">Search Statistics</h3>
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
        <div>
          <div class="text-soft-blue/50">Collection</div>
          <div class="text-soft-blue">{collection}</div>
        </div>
        <div>
          <div class="text-soft-blue/50">Results</div>
          <div class="text-soft-blue">{searchResults.length}</div>
        </div>
        <div>
          <div class="text-soft-blue/50">Avg Score</div>
          <div class="text-soft-blue">
            {formatScore(searchResults.reduce((sum, r) => sum + r.score, 0) / searchResults.length)}
          </div>
        </div>
        <div>
          <div class="text-soft-blue/50">Threshold</div>
          <div class="text-soft-blue">{formatScore(threshold)}</div>
        </div>
      </div>
    </div>
  {/if}
</div>

<style>
  /* Custom range slider styling */
  input[type="range"] {
    -webkit-appearance: none;
    appearance: none;
    background: transparent;
    cursor: pointer;
  }
  
  input[type="range"]::-webkit-slider-track {
    background: rgba(15, 164, 175, 0.2);
    height: 4px;
    border-radius: 2px;
  }
  
  input[type="range"]::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    background: #0FA4AF;
    height: 16px;
    width: 16px;
    border-radius: 50%;
    margin-top: -6px;
  }
  
  input[type="range"]::-moz-range-track {
    background: rgba(15, 164, 175, 0.2);
    height: 4px;
    border-radius: 2px;
  }
  
  input[type="range"]::-moz-range-thumb {
    background: #0FA4AF;
    height: 16px;
    width: 16px;
    border-radius: 50%;
    border: none;
  }
</style>