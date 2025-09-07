<script lang="ts">
  import '../app.css';
  import { page } from '$app/stores';
</script>

<div class="min-h-screen bg-dark-petrol">
  <!-- Navigation -->
  <nav class="bg-teal-dark/50 backdrop-blur-sm border-b border-soft-blue/20">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div class="flex items-center justify-between h-16">
        <div class="flex items-center">
          <div class="flex-shrink-0">
            <h1 class="text-2xl font-bold text-cyan">TRIZ Agent</h1>
          </div>
          <div class="hidden md:block ml-10">
            <div class="flex items-baseline space-x-4">
              <a 
                href="/" 
                class="px-3 py-2 rounded-md text-sm font-medium {$page.url.pathname === '/' ? 'bg-dark-petrol text-cyan' : 'text-soft-blue hover:text-cyan'}"
              >
                Dashboard
              </a>
              <a 
                href="/problems" 
                class="px-3 py-2 rounded-md text-sm font-medium {$page.url.pathname.startsWith('/problems') ? 'bg-dark-petrol text-cyan' : 'text-soft-blue hover:text-cyan'}"
              >
                Problems
              </a>
              <a 
                href="/principles" 
                class="px-3 py-2 rounded-md text-sm font-medium {$page.url.pathname.startsWith('/principles') ? 'bg-dark-petrol text-cyan' : 'text-soft-blue hover:text-cyan'}"
              >
                Principles
              </a>
              <a 
                href="/solutions" 
                class="px-3 py-2 rounded-md text-sm font-medium {$page.url.pathname.startsWith('/solutions') ? 'bg-dark-petrol text-cyan' : 'text-soft-blue hover:text-cyan'}"
              >
                Solutions
              </a>
              <a 
                href="/knowledge" 
                class="px-3 py-2 rounded-md text-sm font-medium {$page.url.pathname.startsWith('/knowledge') ? 'bg-dark-petrol text-cyan' : 'text-soft-blue hover:text-cyan'}"
              >
                Knowledge Base
              </a>
              <a 
                href="/search" 
                class="px-3 py-2 rounded-md text-sm font-medium {$page.url.pathname.startsWith('/search') ? 'bg-dark-petrol text-cyan' : 'text-soft-blue hover:text-cyan'}"
              >
                Search
              </a>
              <a 
                href="/chat" 
                class="px-3 py-2 rounded-md text-sm font-medium {$page.url.pathname.startsWith('/chat') ? 'bg-dark-petrol text-cyan' : 'text-soft-blue hover:text-cyan'}"
              >
                Chat
              </a>
            </div>
          </div>
        </div>
        <div class="flex items-center space-x-4">
          <span class="text-soft-blue/70 text-sm">AI-Powered Innovation</span>
        </div>
      </div>
    </div>
  </nav>

  <!-- Main Content -->
  <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
    <slot />
  </main>
</div>