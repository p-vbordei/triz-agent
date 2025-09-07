#!/usr/bin/env node

import readline from 'readline';
import chalk from 'chalk';
import ora from 'ora';
import { GeminiStyleOrchestrator } from '../server/orchestration/gemini-style-orchestrator';

/**
 * TRIZ CLI - Gemini-style command line interface
 */
class TrizCLI {
  private orchestrator: GeminiStyleOrchestrator;
  private rl: readline.Interface;
  private isProcessing = false;
  private sessionStartTime: Date;
  
  constructor() {
    this.orchestrator = new GeminiStyleOrchestrator();
    this.sessionStartTime = new Date();
    
    // Setup readline interface
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      prompt: chalk.cyan('triz> ')
    });
    
    // Setup event listeners
    this.setupEventListeners();
  }
  
  /**
   * Start the CLI
   */
  async start() {
    this.printWelcome();
    this.rl.prompt();
    
    this.rl.on('line', async (input) => {
      const trimmedInput = input.trim();
      
      // Handle special commands
      if (trimmedInput.startsWith('/')) {
        await this.handleCommand(trimmedInput);
      } else if (trimmedInput) {
        await this.processInput(trimmedInput);
      }
      
      if (!this.isProcessing) {
        this.rl.prompt();
      }
    });
    
    this.rl.on('close', () => {
      this.printGoodbye();
      process.exit(0);
    });
  }
  
  /**
   * Print welcome message
   */
  private printWelcome() {
    console.clear();
    console.log(chalk.bold.cyan(`
╔══════════════════════════════════════════════════════════════╗
║                                                              ║
║     ████████╗██████╗ ██╗███████╗     ██████╗██╗     ██╗    ║
║     ╚══██╔══╝██╔══██╗██║╚══███╔╝    ██╔════╝██║     ██║    ║
║        ██║   ██████╔╝██║  ███╔╝     ██║     ██║     ██║    ║
║        ██║   ██╔══██╗██║ ███╔╝      ██║     ██║     ██║    ║
║        ██║   ██║  ██║██║███████╗    ╚██████╗███████╗██║    ║
║        ╚═╝   ╚═╝  ╚═╝╚═╝╚══════╝     ╚═════╝╚══════╝╚═╝    ║
║                                                              ║
║         Theory of Inventive Problem Solving CLI             ║
║                  Powered by AI Agents                       ║
╚══════════════════════════════════════════════════════════════╝
    `));
    
    console.log(chalk.gray('\nType your problem or question. Use /help for commands.\n'));
  }
  
  /**
   * Print goodbye message
   */
  private printGoodbye() {
    const duration = Math.round((Date.now() - this.sessionStartTime.getTime()) / 1000);
    console.log(chalk.cyan(`\n\nSession ended. Duration: ${duration}s\n`));
    console.log(chalk.gray('Thank you for using TRIZ CLI!\n'));
  }
  
  /**
   * Handle special commands
   */
  private async handleCommand(command: string) {
    const [cmd, ...args] = command.slice(1).split(' ');
    
    switch (cmd) {
      case 'help':
        this.printHelp();
        break;
      
      case 'clear':
        console.clear();
        break;
      
      case 'principles':
        await this.listPrinciples(args[0]);
        break;
      
      case 'search':
        await this.search(args.join(' '));
        break;
      
      case 'workflow':
        this.showWorkflow();
        break;
      
      case 'agents':
        this.listAgents();
        break;
      
      case 'exit':
      case 'quit':
        this.rl.close();
        break;
      
      default:
        console.log(chalk.red(`Unknown command: ${cmd}. Type /help for available commands.`));
    }
  }
  
  /**
   * Print help information
   */
  private printHelp() {
    console.log(chalk.yellow('\n=== Available Commands ===\n'));
    
    const commands = [
      { cmd: '/help', desc: 'Show this help message' },
      { cmd: '/clear', desc: 'Clear the screen' },
      { cmd: '/principles [query]', desc: 'List or search TRIZ principles' },
      { cmd: '/search <query>', desc: 'Search the knowledge base' },
      { cmd: '/workflow', desc: 'Show the TRIZ workflow stages' },
      { cmd: '/agents', desc: 'List available AI agents' },
      { cmd: '/exit', desc: 'Exit the CLI' }
    ];
    
    commands.forEach(({ cmd, desc }) => {
      console.log(`  ${chalk.cyan(cmd.padEnd(20))} ${chalk.gray(desc)}`);
    });
    
    console.log(chalk.yellow('\n=== Query Examples ===\n'));
    
    const examples = [
      'How can I reduce weight without losing strength?',
      'Find solutions for noise reduction in motors',
      'What principles apply to thermal management?',
      'Evaluate this solution: using composite materials'
    ];
    
    examples.forEach(ex => {
      console.log(`  ${chalk.gray('•')} ${chalk.white(ex)}`);
    });
    
    console.log();
  }
  
  /**
   * Process user input through the orchestrator
   */
  private async processInput(input: string) {
    this.isProcessing = true;
    console.log(); // New line for better formatting
    
    const spinner = ora({
      text: 'Thinking...',
      color: 'cyan'
    });
    
    try {
      let lastSpinner: any = null;
      
      // Process through orchestrator with streaming
      for await (const response of this.orchestrator.chat(input)) {
        // Stop previous spinner if exists
        if (lastSpinner) {
          lastSpinner.succeed();
          lastSpinner = null;
        }
        
        switch (response.type) {
          case 'thinking':
            if (spinner.isSpinning) {
              spinner.text = response.content;
            }
            break;
          
          case 'stage':
            if (spinner.isSpinning) {
              spinner.succeed();
            }
            lastSpinner = ora({
              text: response.content,
              color: 'blue'
            }).start();
            break;
          
          case 'result':
            if (lastSpinner) {
              lastSpinner.succeed();
              lastSpinner = null;
            }
            this.printResult(response.content, response.metadata);
            break;
          
          case 'principle':
            this.printPrinciple(response.content);
            break;
          
          case 'solutions':
            this.printSolutions(response.content);
            break;
          
          case 'search_results':
            this.printSearchResults(response.content);
            break;
          
          case 'summary':
            if (lastSpinner) {
              lastSpinner.succeed();
            }
            console.log(chalk.green('\n=== Summary ===\n'));
            console.log(response.content);
            break;
          
          default:
            if (spinner.isSpinning) {
              spinner.stop();
            }
            console.log(chalk.gray(`[${response.type}]`), response.content);
        }
      }
      
      // Stop any remaining spinners
      if (spinner.isSpinning) {
        spinner.succeed();
      }
      if (lastSpinner) {
        lastSpinner.succeed();
      }
      
    } catch (error) {
      spinner.fail('Error processing request');
      console.error(chalk.red('\nError:'), error.message);
    } finally {
      this.isProcessing = false;
      console.log(); // Empty line before prompt
    }
  }
  
  /**
   * Print formatted result
   */
  private printResult(content: any, metadata: any) {
    console.log(chalk.blue(`\n→ ${metadata?.agent || 'Result'}:\n`));
    
    if (typeof content === 'object') {
      // Format object content
      if (content.components) {
        console.log(chalk.yellow('  Components:'));
        content.components.forEach((c: any) => {
          console.log(`    • ${c.name} (${c.type})`);
        });
      }
      
      if (content.functions) {
        console.log(chalk.yellow('\n  Functions:'));
        content.functions.forEach((f: any) => {
          const color = f.type === 'useful' ? chalk.green : 
                       f.type === 'harmful' ? chalk.red : chalk.gray;
          console.log(color(`    • ${f.name}: ${f.subject} → ${f.action} → ${f.object}`));
        });
      }
      
      if (content.contradictions) {
        console.log(chalk.yellow('\n  Contradictions:'));
        content.contradictions.forEach((c: any) => {
          console.log(chalk.red(`    • ${c.description}`));
          console.log(chalk.gray(`      Improving: ${c.improving}, Worsening: ${c.worsening}`));
        });
      }
      
      if (content.solutions) {
        console.log(chalk.yellow('\n  Solutions:'));
        content.solutions.forEach((s: any) => {
          console.log(`    • ${s.contradiction}`);
          s.suggestedPrinciples?.forEach((p: any) => {
            console.log(chalk.green(`      → ${p.name} (${Math.round(p.relevance * 100)}%)`));
          });
        });
      }
      
      if (content.appliedSolutions) {
        console.log(chalk.yellow('\n  Applied Solutions:'));
        content.appliedSolutions.forEach((s: any) => {
          console.log(chalk.green(`    • ${s.principle} (${s.confidence}% confidence)`));
          console.log(chalk.gray(`      ${s.application}`));
        });
      }
      
      if (content.topSolutions) {
        console.log(chalk.yellow('\n  Top Solutions:'));
        content.topSolutions.forEach((s: any, i: number) => {
          console.log(chalk.green(`    ${i + 1}. ${s.name}`));
          console.log(chalk.gray(`       Confidence: ${s.confidence}%, Feasibility: ${s.feasibility}%, Risk: ${s.risk}%`));
        });
      }
    } else {
      console.log(chalk.white(`  ${content}`));
    }
  }
  
  /**
   * Print principle details
   */
  private printPrinciple(principle: any) {
    console.log(chalk.green(`\n📋 Principle ${principle.id}: ${principle.name}`));
    console.log(chalk.white(`   ${principle.description}`));
    if (principle.relevance) {
      console.log(chalk.gray(`   Relevance: ${Math.round(principle.relevance * 100)}%`));
    }
    if (principle.examples?.length > 0) {
      console.log(chalk.yellow('   Examples:'));
      principle.examples.slice(0, 2).forEach((ex: any) => {
        console.log(chalk.gray(`   • ${ex.description}`));
      });
    }
  }
  
  /**
   * Print solutions
   */
  private printSolutions(solutions: any[]) {
    console.log(chalk.green(`\n💡 Found ${solutions.length} solutions:\n`));
    solutions.forEach((sol: any, i: number) => {
      console.log(chalk.white(`${i + 1}. ${sol.title || sol.description}`));
      if (sol.similarity) {
        console.log(chalk.gray(`   Similarity: ${Math.round(sol.similarity * 100)}%`));
      }
    });
  }
  
  /**
   * Print search results
   */
  private printSearchResults(results: any) {
    console.log(chalk.blue(`\n🔍 ${results.collection}:`));
    results.results.forEach((item: any) => {
      console.log(chalk.white(`  • ${item.metadata?.name || item.id}`));
      console.log(chalk.gray(`    Score: ${Math.round(item.score * 100)}%`));
    });
  }
  
  /**
   * List TRIZ principles
   */
  private async listPrinciples(query?: string) {
    const spinner = ora('Loading principles...').start();
    
    try {
      // This would normally fetch from database
      const principles = [
        { id: 1, name: 'Segmentation' },
        { id: 2, name: 'Taking out' },
        { id: 3, name: 'Local quality' },
        { id: 4, name: 'Asymmetry' },
        { id: 5, name: 'Merging' }
      ];
      
      spinner.succeed('Principles loaded');
      
      console.log(chalk.yellow('\n=== TRIZ Principles ===\n'));
      principles.forEach(p => {
        console.log(chalk.cyan(`  ${p.id}.`.padEnd(5)) + chalk.white(p.name));
      });
      console.log();
      
    } catch (error) {
      spinner.fail('Failed to load principles');
    }
  }
  
  /**
   * Search knowledge base
   */
  private async search(query: string) {
    if (!query) {
      console.log(chalk.red('Please provide a search query'));
      return;
    }
    
    await this.processInput(query);
  }
  
  /**
   * Show TRIZ workflow
   */
  private showWorkflow() {
    console.log(chalk.yellow('\n=== TRIZ Workflow Stages ===\n'));
    
    const stages = [
      '1. Problem Definition',
      '2. Function Analysis', 
      '3. Contradiction Identification',
      '4. Parameter Mapping',
      '5. Principle Selection',
      '6. Solution Generation',
      '7. Cross-Industry Search',
      '8. Feasibility Analysis',
      '9. Implementation Planning'
    ];
    
    stages.forEach(stage => {
      console.log(chalk.cyan(`  ${stage}`));
    });
    console.log();
  }
  
  /**
   * List available agents
   */
  private listAgents() {
    console.log(chalk.yellow('\n=== Available AI Agents ===\n'));
    
    const agents = [
      { name: 'Problem Analyzer', role: 'Decomposes problems into components' },
      { name: 'Contradiction Finder', role: 'Identifies technical contradictions' },
      { name: 'Solution Explorer', role: 'Searches for innovative solutions' },
      { name: 'Principle Applicator', role: 'Applies TRIZ principles' },
      { name: 'Evaluator', role: 'Assesses solution feasibility' }
    ];
    
    agents.forEach(agent => {
      console.log(chalk.green(`  🤖 ${agent.name}`));
      console.log(chalk.gray(`     ${agent.role}`));
    });
    console.log();
  }
  
  /**
   * Setup event listeners for orchestrator
   */
  private setupEventListeners() {
    this.orchestrator.on('agent:call', (data) => {
      if (process.env.DEBUG) {
        console.log(chalk.dim(`[DEBUG] Calling agent: ${data.agent}`));
      }
    });
    
    this.orchestrator.on('agent:result', (data) => {
      if (process.env.DEBUG) {
        console.log(chalk.dim(`[DEBUG] Agent ${data.agent} completed`));
      }
    });
    
    this.orchestrator.on('agent:error', (data) => {
      console.log(chalk.red(`[ERROR] Agent ${data.agent}: ${data.error}`));
    });
  }
}

// Export for use as module
export { TrizCLI };

// Run if called directly
if (require.main === module) {
  const cli = new TrizCLI();
  cli.start().catch(console.error);
}