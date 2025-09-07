<script>
  import { onMount, onDestroy } from 'svelte';
  import { afterNavigate } from '$app/navigation';
  
  let messages = [];
  let inputMessage = '';
  let isProcessing = false;
  let sessionId = null;
  let messageContainer;
  let eventSource = null;
  let currentStreamingMessage = null;
  
  onMount(() => {
    // Generate session ID (browser-compatible)
    sessionId = Math.random().toString(36).substring(2) + Date.now().toString(36);
    
    // Add welcome message
    messages = [{
      type: 'system',
      content: 'Welcome to TRIZ Agent System! I can help you solve technical problems using TRIZ methodology. Try asking me to solve a problem or search for innovative solutions.',
      timestamp: new Date()
    }];
  });
  
  onDestroy(() => {
    // Clean up event source if exists
    if (eventSource) {
      eventSource.close();
    }
  });
  
  afterNavigate(() => {
    scrollToBottom();
  });
  
  async function sendMessage() {
    if (!inputMessage.trim() || isProcessing) return;
    
    const userMessage = inputMessage.trim();
    inputMessage = '';
    
    // Add user message
    messages = [...messages, {
      type: 'user',
      content: userMessage,
      timestamp: new Date()
    }];
    
    isProcessing = true;
    scrollToBottom();
    
    try {
      // Create streaming connection
      eventSource = new EventSource(`/api/chat?message=${encodeURIComponent(userMessage)}&sessionId=${sessionId}&streaming=true`);
      
      // Initialize assistant message
      currentStreamingMessage = {
        type: 'assistant',
        content: [],
        timestamp: new Date(),
        stages: []
      };
      
      eventSource.onmessage = (event) => {
        if (event.data === '[DONE]') {
          eventSource.close();
          eventSource = null;
          isProcessing = false;
          return;
        }
        
        try {
          const response = JSON.parse(event.data);
          handleStreamResponse(response);
        } catch (error) {
          console.error('Error parsing stream data:', error);
        }
      };
      
      eventSource.onerror = (error) => {
        console.error('Stream error:', error);
        eventSource.close();
        eventSource = null;
        isProcessing = false;
        
        messages = [...messages, {
          type: 'error',
          content: 'Connection error. Please try again.',
          timestamp: new Date()
        }];
      };
      
    } catch (error) {
      console.error('Error sending message:', error);
      isProcessing = false;
      
      messages = [...messages, {
        type: 'error',
        content: 'Failed to send message. Please try again.',
        timestamp: new Date()
      }];
    }
  }
  
  function handleStreamResponse(response) {
    if (!currentStreamingMessage) return;
    
    switch (response.type) {
      case 'thinking':
        // Update thinking status
        currentStreamingMessage.thinking = response.content;
        break;
      
      case 'stage':
        // Add stage marker
        currentStreamingMessage.stages.push({
          name: response.content,
          timestamp: new Date()
        });
        currentStreamingMessage.currentStage = response.content;
        break;
      
      case 'result':
        // Add result content
        currentStreamingMessage.content.push({
          type: 'result',
          data: response.content,
          agent: response.metadata?.agent
        });
        break;
      
      case 'principle':
        // Add principle
        currentStreamingMessage.content.push({
          type: 'principle',
          data: response.content
        });
        break;
      
      case 'solutions':
        // Add solutions
        currentStreamingMessage.content.push({
          type: 'solutions',
          data: response.content
        });
        break;
      
      case 'summary':
        // Add summary
        currentStreamingMessage.content.push({
          type: 'summary',
          data: response.content
        });
        currentStreamingMessage.thinking = null;
        currentStreamingMessage.currentStage = null;
        break;
      
      default:
        // Add generic content
        currentStreamingMessage.content.push({
          type: response.type,
          data: response.content
        });
    }
    
    // Update messages array
    const existingIndex = messages.findIndex(m => m === currentStreamingMessage);
    if (existingIndex >= 0) {
      messages = [...messages];
    } else {
      messages = [...messages, currentStreamingMessage];
    }
    
    scrollToBottom();
  }
  
  function scrollToBottom() {
    if (messageContainer) {
      setTimeout(() => {
        messageContainer.scrollTop = messageContainer.scrollHeight;
      }, 10);
    }
  }
  
  function handleKeypress(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  }
  
  function formatContent(content) {
    if (typeof content === 'string') return content;
    if (!content) return '';
    
    // Format object content for display
    if (content.components) {
      return `Components: ${content.components.map(c => c.name).join(', ')}`;
    }
    if (content.contradictions) {
      return `Found ${content.contradictions.length} contradictions`;
    }
    if (content.solutions) {
      return `Generated ${content.solutions.length} solutions`;
    }
    if (content.topSolutions) {
      return content.topSolutions.map((s, i) => 
        `${i + 1}. ${s.name} (${s.confidence}% confidence)`
      ).join('\n');
    }
    
    return JSON.stringify(content, null, 2);
  }
</script>

<svelte:head>
  <title>TRIZ Agent Chat - Multi-Agent Problem Solving</title>
</svelte:head>

<div class="flex flex-col h-[calc(100vh-64px)]">
  <!-- Header -->
  <div class="bg-teal-dark/50 backdrop-blur-sm border-b border-soft-blue/20 px-6 py-4">
    <h1 class="text-2xl font-bold text-cyan">TRIZ Agent Chat</h1>
    <p class="text-soft-blue/80 text-sm mt-1">
      Gemini-style multi-agent problem solving
    </p>
  </div>
  
  <!-- Messages Container -->
  <div 
    bind:this={messageContainer}
    class="flex-1 overflow-y-auto px-6 py-4 space-y-4"
  >
    {#each messages as message}
      <div class="flex {message.type === 'user' ? 'justify-end' : 'justify-start'}">
        <div class="max-w-3xl">
          <!-- Message bubble -->
          <div class="rounded-lg px-4 py-3 {
            message.type === 'user' ? 'bg-cyan/20 text-soft-blue' :
            message.type === 'error' ? 'bg-red-900/20 text-red-400' :
            message.type === 'system' ? 'bg-teal-dark/50 text-soft-blue/80' :
            'bg-dark-petrol/80 text-soft-blue'
          }">
            <!-- Thinking indicator -->
            {#if message.thinking}
              <div class="text-cyan/70 text-sm mb-2 italic">
                💭 {message.thinking}
              </div>
            {/if}
            
            <!-- Current stage -->
            {#if message.currentStage}
              <div class="text-cyan text-sm font-semibold mb-2">
                ⚡ {message.currentStage}
              </div>
            {/if}
            
            <!-- Message content -->
            {#if typeof message.content === 'string'}
              <div class="whitespace-pre-wrap">{message.content}</div>
            {:else if Array.isArray(message.content)}
              <div class="space-y-3">
                {#each message.content as item}
                  {#if item.type === 'result'}
                    <div class="border-l-2 border-cyan/50 pl-3">
                      <div class="text-xs text-cyan/70 mb-1">
                        {item.agent || 'Result'}
                      </div>
                      <div class="text-sm whitespace-pre-wrap">
                        {formatContent(item.data)}
                      </div>
                    </div>
                  {:else if item.type === 'principle'}
                    <div class="bg-teal-dark/30 rounded p-2">
                      <div class="font-semibold text-cyan">
                        📋 {item.data.name}
                      </div>
                      <div class="text-sm mt-1">
                        {item.data.description}
                      </div>
                    </div>
                  {:else if item.type === 'solutions'}
                    <div class="space-y-2">
                      <div class="text-cyan font-semibold">
                        💡 Solutions Found:
                      </div>
                      {#each item.data.slice(0, 3) as solution}
                        <div class="ml-4 text-sm">
                          • {solution.title || solution.description}
                        </div>
                      {/each}
                    </div>
                  {:else if item.type === 'summary'}
                    <div class="bg-cyan/10 rounded-lg p-3 mt-2">
                      <div class="whitespace-pre-wrap text-sm">
                        {item.data}
                      </div>
                    </div>
                  {:else}
                    <div class="text-sm">
                      {formatContent(item.data)}
                    </div>
                  {/if}
                {/each}
              </div>
            {/if}
            
            <!-- Stages completed -->
            {#if message.stages && message.stages.length > 0}
              <div class="mt-3 pt-3 border-t border-soft-blue/20">
                <div class="flex flex-wrap gap-1">
                  {#each message.stages as stage}
                    <span class="text-xs px-2 py-0.5 rounded-full bg-cyan/20 text-cyan">
                      ✓ {stage.name}
                    </span>
                  {/each}
                </div>
              </div>
            {/if}
          </div>
          
          <!-- Timestamp -->
          <div class="text-xs text-soft-blue/50 mt-1 px-1">
            {new Date(message.timestamp).toLocaleTimeString()}
          </div>
        </div>
      </div>
    {/each}
    
    <!-- Processing indicator -->
    {#if isProcessing}
      <div class="flex justify-start">
        <div class="bg-dark-petrol/80 rounded-lg px-4 py-3">
          <div class="flex items-center space-x-2">
            <div class="flex space-x-1">
              <div class="w-2 h-2 bg-cyan rounded-full animate-bounce" style="animation-delay: 0ms"></div>
              <div class="w-2 h-2 bg-cyan rounded-full animate-bounce" style="animation-delay: 150ms"></div>
              <div class="w-2 h-2 bg-cyan rounded-full animate-bounce" style="animation-delay: 300ms"></div>
            </div>
            <span class="text-soft-blue/70 text-sm">Processing...</span>
          </div>
        </div>
      </div>
    {/if}
  </div>
  
  <!-- Input Area -->
  <div class="border-t border-soft-blue/20 bg-teal-dark/30 px-6 py-4">
    <div class="flex gap-3">
      <textarea
        bind:value={inputMessage}
        on:keypress={handleKeypress}
        placeholder="Describe your problem or ask a question..."
        disabled={isProcessing}
        class="flex-1 px-4 py-3 bg-dark-petrol/80 border border-soft-blue/30 rounded-lg text-soft-blue placeholder-soft-blue/50 focus:outline-none focus:border-cyan resize-none"
        rows="2"
      />
      <button
        on:click={sendMessage}
        disabled={isProcessing || !inputMessage.trim()}
        class="px-6 py-3 bg-cyan text-dark-petrol font-semibold rounded-lg hover:bg-soft-blue disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {isProcessing ? 'Processing...' : 'Send'}
      </button>
    </div>
    
    <!-- Example queries -->
    <div class="mt-3 flex flex-wrap gap-2">
      <span class="text-xs text-soft-blue/50">Try:</span>
      {#each [
        'How can I reduce weight without losing strength?',
        'Find solutions for noise reduction',
        'What is the segmentation principle?'
      ] as example}
        <button
          on:click={() => inputMessage = example}
          disabled={isProcessing}
          class="text-xs px-2 py-1 rounded-full bg-teal-dark/50 text-cyan/70 hover:bg-teal-dark hover:text-cyan transition-colors disabled:opacity-50"
        >
          {example}
        </button>
      {/each}
    </div>
  </div>
</div>

<style>
  @keyframes bounce {
    0%, 60%, 100% {
      transform: translateY(0);
    }
    30% {
      transform: translateY(-10px);
    }
  }
</style>