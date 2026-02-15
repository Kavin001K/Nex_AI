<!-- NEX AI Signup 1: Identity -->
<!DOCTYPE html>

<html class="dark" lang="en"><head>
<meta charset="utf-8"/>
<meta content="width=device-width, initial-scale=1.0" name="viewport"/>
<title>NEX AI Signup 1: Identity</title>
<script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&amp;display=swap" rel="stylesheet"/>
<link href="https://fonts.googleapis.com/icon?family=Material+Icons+Round" rel="stylesheet"/>
<link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=swap" rel="stylesheet"/>
<script id="tailwind-config">
        tailwind.config = {
            darkMode: "class",
            theme: {
                extend: {
                    colors: {
                        "primary": "#3713ec",
                        "primary-hover": "#2c0ebf",
                        "background-light": "#f6f6f8",
                        "background-dark": "#131022",
                        "surface-dark": "#1c1836",
                        "surface-dark-lighter": "#282346",
                    },
                    fontFamily: {
                        "display": ["Inter", "sans-serif"]
                    },
                    borderRadius: {
                        "DEFAULT": "0.25rem",
                        "lg": "0.5rem",
                        "xl": "0.75rem",
                        "2xl": "1rem",
                        "3xl": "1.5rem",
                        "full": "9999px"
                    },
                },
            },
        }
    </script>
<style>
        /* Custom scrollbar hiding */
        .hide-scrollbar::-webkit-scrollbar {
            display: none;
        }
        .hide-scrollbar {
            -ms-overflow-style: none;
            scrollbar-width: none;
        }
    </style>
<style>
    body {
      min-height: max(884px, 100dvh);
    }
  </style>
  </head>
<body class="bg-background-light dark:bg-background-dark font-display text-slate-800 dark:text-white min-h-screen flex items-center justify-center p-0 sm:p-4 antialiased selection:bg-primary selection:text-white">
<!-- Mobile Container -->
<div class="w-full h-screen sm:h-[844px] sm:w-[390px] bg-white dark:bg-background-dark sm:rounded-[40px] shadow-2xl overflow-hidden relative flex flex-col sm:border sm:border-white/10">
<!-- Background Gradient Glow -->
<div class="absolute top-0 left-0 w-full h-[300px] bg-gradient-to-b from-primary/20 via-primary/5 to-transparent pointer-events-none z-0"></div>
<div class="absolute -top-20 -right-20 w-64 h-64 bg-primary/20 rounded-full blur-3xl pointer-events-none z-0"></div>
<!-- Header / Nav -->
<header class="relative z-10 px-6 pt-12 pb-4 flex justify-between items-center w-full">
<button class="text-slate-400 hover:text-white transition-colors">
<span class="material-icons-round">arrow_back</span>
</button>
<div class="flex space-x-1.5 items-center">
<div class="h-1.5 w-8 rounded-full bg-primary"></div>
<div class="h-1.5 w-2 rounded-full bg-slate-700"></div>
<div class="h-1.5 w-2 rounded-full bg-slate-700"></div>
</div>
<button class="text-primary font-medium text-sm">Skip</button>
</header>
<!-- Scrollable Content -->
<main class="flex-1 overflow-y-auto hide-scrollbar px-6 pb-24 relative z-10">
<!-- Headline -->
<div class="mb-8">
<h1 class="text-3xl font-bold tracking-tight mb-2">Claim Your Identity</h1>
<p class="text-slate-400 text-sm">Let's build your professional AI persona.</p>
</div>
<!-- Profile Photo Upload -->
<div class="flex justify-center mb-8">
<div class="relative group cursor-pointer">
<div class="w-28 h-28 rounded-full bg-surface-dark border-2 border-dashed border-slate-600 group-hover:border-primary transition-all flex items-center justify-center overflow-hidden relative">
<!-- Placeholder Icon -->
<span class="material-icons-round text-4xl text-slate-500 group-hover:text-primary transition-colors">add_a_photo</span>
<!-- Actual Image (Hidden until upload) -->
<img alt="" class="hidden w-full h-full object-cover" data-alt="User profile photo placeholder" src=""/>
</div>
<div class="absolute bottom-0 right-0 bg-primary w-8 h-8 rounded-full flex items-center justify-center border-4 border-background-dark shadow-lg">
<span class="material-icons-round text-white text-xs">edit</span>
</div>
</div>
</div>
<!-- Form Fields -->
<div class="space-y-6">
<!-- Name -->
<div class="relative">
<input class="peer w-full bg-surface-dark border border-slate-700 rounded-xl px-4 pt-6 pb-2 text-white placeholder-transparent focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all" id="fullname" placeholder="Full Name" type="text"/>
<label class="absolute left-4 top-4 text-xs text-slate-400 transition-all peer-placeholder-shown:text-base peer-placeholder-shown:text-slate-500 peer-placeholder-shown:top-4 peer-focus:top-2 peer-focus:text-xs peer-focus:text-primary" for="fullname">
                        Full Name
                    </label>
</div>
<!-- Username -->
<div class="relative">
<input class="peer w-full bg-surface-dark border border-slate-700 rounded-xl px-4 pt-6 pb-2 text-white placeholder-transparent focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all" id="username" placeholder="Username" type="text"/>
<label class="absolute left-4 top-4 text-xs text-slate-400 transition-all peer-placeholder-shown:text-base peer-placeholder-shown:text-slate-500 peer-placeholder-shown:top-4 peer-focus:top-2 peer-focus:text-xs peer-focus:text-primary" for="username">
                        Username
                    </label>
<!-- Live Preview -->
<div class="absolute right-4 top-1/2 -translate-y-1/2 pt-2">
<span class="text-sm font-medium text-primary bg-primary/10 px-2 py-1 rounded-md">@user.nex</span>
</div>
</div>
<!-- Role Selector -->
<div>
<label class="block text-sm font-medium text-slate-300 mb-3">What best describes you?</label>
<div class="grid grid-cols-2 gap-3">
<!-- Option: Founder -->
<label class="cursor-pointer group relative">
<input class="peer sr-only" name="role" type="radio"/>
<div class="bg-surface-dark border border-slate-700 rounded-xl p-4 flex flex-col items-start gap-2 transition-all peer-checked:border-primary peer-checked:bg-primary/10 peer-checked:shadow-[0_0_15px_rgba(55,19,236,0.3)] hover:bg-surface-dark-lighter">
<div class="p-2 bg-slate-800 rounded-lg text-slate-300 peer-checked:bg-primary peer-checked:text-white transition-colors">
<span class="material-icons-round text-lg">rocket_launch</span>
</div>
<span class="text-sm font-medium text-slate-200 group-hover:text-white">Founder</span>
</div>
</label>
<!-- Option: Developer -->
<label class="cursor-pointer group relative">
<input checked="" class="peer sr-only" name="role" type="radio"/>
<div class="bg-surface-dark border border-slate-700 rounded-xl p-4 flex flex-col items-start gap-2 transition-all peer-checked:border-primary peer-checked:bg-primary/10 peer-checked:shadow-[0_0_15px_rgba(55,19,236,0.3)] hover:bg-surface-dark-lighter">
<div class="p-2 bg-slate-800 rounded-lg text-slate-300 peer-checked:bg-primary peer-checked:text-white transition-colors">
<span class="material-icons-round text-lg">code</span>
</div>
<span class="text-sm font-medium text-slate-200 group-hover:text-white">Developer</span>
</div>
</label>
<!-- Option: Product -->
<label class="cursor-pointer group relative">
<input class="peer sr-only" name="role" type="radio"/>
<div class="bg-surface-dark border border-slate-700 rounded-xl p-4 flex flex-col items-start gap-2 transition-all peer-checked:border-primary peer-checked:bg-primary/10 peer-checked:shadow-[0_0_15px_rgba(55,19,236,0.3)] hover:bg-surface-dark-lighter">
<div class="p-2 bg-slate-800 rounded-lg text-slate-300 peer-checked:bg-primary peer-checked:text-white transition-colors">
<span class="material-icons-round text-lg">layers</span>
</div>
<span class="text-sm font-medium text-slate-200 group-hover:text-white">Product</span>
</div>
</label>
<!-- Option: Investor -->
<label class="cursor-pointer group relative">
<input class="peer sr-only" name="role" type="radio"/>
<div class="bg-surface-dark border border-slate-700 rounded-xl p-4 flex flex-col items-start gap-2 transition-all peer-checked:border-primary peer-checked:bg-primary/10 peer-checked:shadow-[0_0_15px_rgba(55,19,236,0.3)] hover:bg-surface-dark-lighter">
<div class="p-2 bg-slate-800 rounded-lg text-slate-300 peer-checked:bg-primary peer-checked:text-white transition-colors">
<span class="material-icons-round text-lg">trending_up</span>
</div>
<span class="text-sm font-medium text-slate-200 group-hover:text-white">Investor</span>
</div>
</label>
</div>
</div>
<!-- Experience Level Chips -->
<div>
<label class="block text-sm font-medium text-slate-300 mb-3">Current Level</label>
<div class="flex space-x-2 overflow-x-auto hide-scrollbar pb-2 -mx-6 px-6">
<label class="cursor-pointer flex-shrink-0">
<input class="peer sr-only" name="level" type="radio"/>
<span class="px-4 py-2 rounded-full border border-slate-700 bg-surface-dark text-sm font-medium text-slate-400 transition-all peer-checked:bg-primary peer-checked:border-primary peer-checked:text-white peer-checked:shadow-[0_0_10px_rgba(55,19,236,0.4)] hover:border-slate-500">
                                Student
                            </span>
</label>
<label class="cursor-pointer flex-shrink-0">
<input class="peer sr-only" name="level" type="radio"/>
<span class="px-4 py-2 rounded-full border border-slate-700 bg-surface-dark text-sm font-medium text-slate-400 transition-all peer-checked:bg-primary peer-checked:border-primary peer-checked:text-white peer-checked:shadow-[0_0_10px_rgba(55,19,236,0.4)] hover:border-slate-500">
                                Entry-Level
                            </span>
</label>
<label class="cursor-pointer flex-shrink-0">
<input checked="" class="peer sr-only" name="level" type="radio"/>
<span class="px-4 py-2 rounded-full border border-slate-700 bg-surface-dark text-sm font-medium text-slate-400 transition-all peer-checked:bg-primary peer-checked:border-primary peer-checked:text-white peer-checked:shadow-[0_0_10px_rgba(55,19,236,0.4)] hover:border-slate-500">
                                Senior
                            </span>
</label>
<label class="cursor-pointer flex-shrink-0">
<input class="peer sr-only" name="level" type="radio"/>
<span class="px-4 py-2 rounded-full border border-slate-700 bg-surface-dark text-sm font-medium text-slate-400 transition-all peer-checked:bg-primary peer-checked:border-primary peer-checked:text-white peer-checked:shadow-[0_0_10px_rgba(55,19,236,0.4)] hover:border-slate-500">
                                Executive
                            </span>
</label>
<label class="cursor-pointer flex-shrink-0">
<input class="peer sr-only" name="level" type="radio"/>
<span class="px-4 py-2 rounded-full border border-slate-700 bg-surface-dark text-sm font-medium text-slate-400 transition-all peer-checked:bg-primary peer-checked:border-primary peer-checked:text-white peer-checked:shadow-[0_0_10px_rgba(55,19,236,0.4)] hover:border-slate-500">
                                C-Suite
                            </span>
</label>
</div>
</div>
</div>
</main>
<!-- Fixed Bottom Action -->
<div class="absolute bottom-0 left-0 w-full bg-gradient-to-t from-background-dark via-background-dark to-transparent pt-12 pb-8 px-6 z-20">
<button class="w-full bg-primary hover:bg-primary-hover text-white font-semibold py-4 rounded-xl shadow-[0_4px_20px_rgba(55,19,236,0.4)] flex items-center justify-center gap-2 transition-all active:scale-[0.98]">
                Continue
                <span class="material-icons-round text-sm">arrow_forward_ios</span>
</button>
</div>
</div>
</body></html>

<!-- NEX AI Signup 3: Expertise -->
<!DOCTYPE html>

<html class="dark" lang="en"><head>
<meta charset="utf-8"/>
<meta content="width=device-width, initial-scale=1.0" name="viewport"/>
<title>NEX AI Signup 3: Expertise</title>
<!-- Google Fonts -->
<link href="https://fonts.googleapis.com" rel="preconnect"/>
<link crossorigin="" href="https://fonts.gstatic.com" rel="preconnect"/>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&amp;display=swap" rel="stylesheet"/>
<!-- Material Icons -->
<link href="https://fonts.googleapis.com/icon?family=Material+Icons+Round" rel="stylesheet"/>
<link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=swap" rel="stylesheet"/>
<!-- Tailwind CSS -->
<script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
<!-- Tailwind Config -->
<script id="tailwind-config">
      tailwind.config = {
        darkMode: "class",
        theme: {
          extend: {
            colors: {
              "primary": "#3713ec",
              "background-light": "#f6f6f8",
              "background-dark": "#131022",
              "surface-dark": "#1c1932", // Slightly lighter for cards/inputs
            },
            fontFamily: {
              "display": ["Inter", "sans-serif"]
            },
            borderRadius: {"DEFAULT": "0.25rem", "lg": "0.5rem", "xl": "0.75rem", "full": "9999px"},
            boxShadow: {
                'glow': '0 0 15px -3px rgba(55, 19, 236, 0.4)',
                'glow-sm': '0 0 8px -2px rgba(55, 19, 236, 0.3)',
            }
          },
        },
      }
    </script>
<style>
        /* Custom scrollbar hiding for clean mobile look */
        .no-scrollbar::-webkit-scrollbar {
            display: none;
        }
        .no-scrollbar {
            -ms-overflow-style: none;
            scrollbar-width: none;
        }
        /* Custom range slider styling */
        input[type=range]::-webkit-slider-thumb {
            -webkit-appearance: none;
            height: 24px;
            width: 24px;
            border-radius: 50%;
            background: #ffffff;
            cursor: pointer;
            margin-top: -10px;
            box-shadow: 0 0 10px rgba(0,0,0,0.5);
            border: 2px solid #3713ec;
        }
        input[type=range]::-webkit-slider-runnable-track {
            width: 100%;
            height: 4px;
            cursor: pointer;
            background: #2a2640;
            border-radius: 2px;
        }
    </style>
<style>
    body {
      min-height: max(884px, 100dvh);
    }
  </style>
  </head>
<body class="bg-background-light dark:bg-background-dark font-display text-gray-900 dark:text-white antialiased min-h-screen flex flex-col items-center justify-center p-0 sm:p-4">
<!-- Mobile Container -->
<main class="w-full max-w-md bg-background-light dark:bg-background-dark min-h-screen sm:min-h-[800px] sm:h-auto sm:rounded-2xl sm:shadow-2xl sm:border sm:border-gray-200 dark:sm:border-white/10 relative overflow-hidden flex flex-col">
<!-- Status Bar Placeholder (iOS style) -->
<div class="h-12 w-full flex items-end justify-between px-6 pb-2 text-xs font-medium text-gray-500 dark:text-gray-400 z-20">
<span>9:41</span>
<div class="flex gap-1.5 items-center">
<span class="material-icons-round text-sm">signal_cellular_alt</span>
<span class="material-icons-round text-sm">wifi</span>
<span class="material-icons-round text-lg rotate-180">battery_full</span>
</div>
</div>
<!-- Top Navigation & Progress -->
<div class="px-6 pt-2 pb-6 z-10">
<div class="flex items-center justify-between mb-6">
<button class="w-10 h-10 flex items-center justify-center rounded-full bg-white/5 dark:bg-white/5 hover:bg-white/10 transition-colors text-gray-600 dark:text-gray-300">
<span class="material-icons-round">arrow_back</span>
</button>
<div class="text-xs font-semibold uppercase tracking-widest text-primary/80 dark:text-primary/80">Step 3 of 6</div>
<button class="w-10 h-10 flex items-center justify-center rounded-full bg-transparent text-gray-400 dark:text-gray-500">
<span class="material-icons-round">help_outline</span>
</button>
</div>
<!-- Progress Bar -->
<div class="w-full h-1.5 bg-gray-200 dark:bg-surface-dark rounded-full overflow-hidden mb-6">
<div class="h-full w-1/2 bg-primary shadow-glow transition-all duration-500 ease-out rounded-full"></div>
</div>
<h1 class="text-2xl font-bold mb-2">Your Expertise</h1>
<p class="text-sm text-gray-500 dark:text-gray-400">Tell us where you excel. This helps us tailor your AI profile.</p>
</div>
<!-- Scrollable Content -->
<div class="flex-1 overflow-y-auto px-6 pb-24 no-scrollbar space-y-8">
<!-- Section 1: Primary Field -->
<div class="space-y-3">
<label class="block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Primary Discipline</label>
<div class="relative group">
<select class="w-full appearance-none bg-white dark:bg-surface-dark border border-gray-200 dark:border-white/5 rounded-xl px-4 py-4 pr-10 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all shadow-sm">
<option>Technology &amp; Engineering</option>
<option>Product Design</option>
<option>Data Science &amp; AI</option>
<option>Product Management</option>
</select>
<div class="absolute inset-y-0 right-0 flex items-center px-4 pointer-events-none text-primary">
<span class="material-icons-round">expand_more</span>
</div>
</div>
</div>
<!-- Section 2: Skills Grid -->
<div class="space-y-3">
<div class="flex justify-between items-end">
<label class="block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Top Skills</label>
<span class="text-xs text-primary cursor-pointer hover:underline">Add Custom +</span>
</div>
<div class="grid grid-cols-2 gap-3">
<!-- Selected Item -->
<button class="flex items-center justify-between px-4 py-3 rounded-lg bg-primary/10 border border-primary text-primary text-sm font-medium shadow-glow-sm transition-all">
<span>Generative AI</span>
<span class="material-icons-round text-base">check</span>
</button>
<!-- Unselected Items -->
<button class="flex items-center justify-center px-4 py-3 rounded-lg bg-white dark:bg-surface-dark border border-gray-200 dark:border-white/5 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 text-sm font-medium transition-all">
<span>Python</span>
</button>
<button class="flex items-center justify-between px-4 py-3 rounded-lg bg-primary/10 border border-primary text-primary text-sm font-medium shadow-glow-sm transition-all">
<span>LLM Finetuning</span>
<span class="material-icons-round text-base">check</span>
</button>
<button class="flex items-center justify-center px-4 py-3 rounded-lg bg-white dark:bg-surface-dark border border-gray-200 dark:border-white/5 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 text-sm font-medium transition-all">
<span>React Native</span>
</button>
<button class="flex items-center justify-center px-4 py-3 rounded-lg bg-white dark:bg-surface-dark border border-gray-200 dark:border-white/5 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 text-sm font-medium transition-all">
<span>System Design</span>
</button>
<button class="flex items-center justify-center px-4 py-3 rounded-lg bg-white dark:bg-surface-dark border border-gray-200 dark:border-white/5 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 text-sm font-medium transition-all">
<span>DevOps</span>
</button>
</div>
</div>
<!-- Section 3: Experience Slider -->
<div class="space-y-4">
<div class="flex justify-between">
<label class="block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Years of Experience</label>
<span class="text-sm font-bold text-primary">5-8 Years</span>
</div>
<div class="px-2 py-2">
<input class="w-full h-1 bg-gray-200 dark:bg-surface-dark rounded-lg appearance-none cursor-pointer" max="100" min="0" type="range" value="65"/>
<div class="flex justify-between text-xs text-gray-400 mt-2 font-medium">
<span>Entry</span>
<span>Mid</span>
<span class="text-white">Senior</span>
<span>Lead</span>
</div>
</div>
</div>
<!-- Section 4: Featured Projects -->
<div class="space-y-4">
<label class="block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Featured Work <span class="normal-case opacity-50 font-normal ml-1">(Optional)</span></label>
<!-- Project Card 1 (Filled State) -->
<div class="group relative bg-white dark:bg-surface-dark border border-gray-200 dark:border-white/5 rounded-xl p-4 transition-all hover:border-primary/50">
<div class="absolute top-4 right-4 text-gray-400 hover:text-red-400 cursor-pointer">
<span class="material-icons-round text-lg">close</span>
</div>
<div class="space-y-3">
<div class="flex items-center gap-3">
<div class="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center text-primary">
<span class="material-icons-round">code</span>
</div>
<div>
<h4 class="text-sm font-semibold">Nexus AI Chatbot</h4>
<p class="text-xs text-gray-500">github.com/nex-bot</p>
</div>
</div>
<p class="text-xs text-gray-400 leading-relaxed border-t border-gray-100 dark:border-white/5 pt-3">
                            An open-source conversational agent built with GPT-4 and vector embeddings for context retention.
                        </p>
</div>
</div>
<!-- Project Card 2 (Empty State) -->
<button class="w-full group border border-dashed border-gray-300 dark:border-gray-600 hover:border-primary rounded-xl p-4 flex flex-col items-center justify-center gap-2 transition-all hover:bg-white/5">
<div class="w-10 h-10 rounded-full bg-gray-100 dark:bg-white/5 group-hover:bg-primary/20 group-hover:text-primary flex items-center justify-center transition-colors text-gray-400">
<span class="material-icons-round">add</span>
</div>
<span class="text-sm font-medium text-gray-500 group-hover:text-primary transition-colors">Add Project</span>
</button>
</div>
</div>
<!-- Sticky Footer Action -->
<div class="absolute bottom-0 left-0 w-full p-6 bg-gradient-to-t from-background-light via-background-light to-transparent dark:from-background-dark dark:via-background-dark dark:to-transparent z-20 pointer-events-none flex justify-center">
<button class="pointer-events-auto w-full max-w-xs bg-primary hover:bg-primary/90 text-white font-semibold py-4 px-6 rounded-xl shadow-glow transition-all flex items-center justify-center gap-2 group">
<span>Continue</span>
<span class="material-icons-round group-hover:translate-x-1 transition-transform">arrow_forward</span>
</button>
</div>
<!-- Background Decorative Elements -->
<div class="absolute top-0 right-0 w-64 h-64 bg-primary/10 rounded-full blur-[80px] -z-10 translate-x-1/2 -translate-y-1/2 pointer-events-none"></div>
<div class="absolute bottom-20 left-0 w-48 h-48 bg-blue-500/10 rounded-full blur-[60px] -z-10 -translate-x-1/2 pointer-events-none"></div>
</main>
</body></html>

<!-- NEX AI Signup 2: Goals -->
<!DOCTYPE html>

<html class="dark" lang="en"><head>
<meta charset="utf-8"/>
<meta content="width=device-width, initial-scale=1.0" name="viewport"/>
<title>NEX AI Signup 2: Goals</title>
<script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&amp;display=swap" rel="stylesheet"/>
<link href="https://fonts.googleapis.com/icon?family=Material+Icons" rel="stylesheet"/>
<link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=swap" rel="stylesheet"/>
<script>
      tailwind.config = {
        darkMode: "class",
        theme: {
          extend: {
            colors: {
              "primary": "#3713ec",
              "background-light": "#f6f6f8",
              "background-dark": "#131022",
              "surface-dark": "#1c192e", // Slightly lighter for cards in dark mode
            },
            fontFamily: {
              "display": ["Inter", "sans-serif"]
            },
            borderRadius: {"DEFAULT": "0.25rem", "lg": "0.5rem", "xl": "0.75rem", "2xl": "1rem", "full": "9999px"},
          },
        },
      }
    </script>
<style>
    body {
      min-height: max(884px, 100dvh);
    }
  </style>
  </head>
<body class="bg-background-light dark:bg-background-dark font-display text-slate-800 dark:text-white min-h-screen flex items-center justify-center p-0 sm:p-4">
<!-- Mobile Container -->
<div class="w-full max-w-md bg-background-light dark:bg-background-dark sm:dark:bg-[#1c192e] sm:rounded-2xl sm:shadow-2xl sm:overflow-hidden h-[100dvh] sm:h-auto sm:min-h-[800px] flex flex-col relative border-x border-slate-200 dark:border-white/5">
<!-- Header Area: Navigation & Progress -->
<header class="px-6 pt-6 pb-2 shrink-0 z-20 bg-background-light/90 dark:bg-background-dark/90 backdrop-blur-md sticky top-0">
<div class="flex items-center justify-between mb-6">
<button class="p-2 -ml-2 rounded-full hover:bg-slate-200 dark:hover:bg-white/10 transition-colors">
<span class="material-icons text-slate-600 dark:text-slate-300">chevron_left</span>
</button>
<div class="text-xs font-medium uppercase tracking-widest text-primary">Step 2 of 6</div>
<button class="text-sm text-slate-500 dark:text-slate-400 font-medium hover:text-primary transition-colors">Skip</button>
</div>
<!-- Progress Bar -->
<div class="w-full h-1 bg-slate-200 dark:bg-white/10 rounded-full overflow-hidden">
<div class="h-full bg-primary w-1/3 rounded-full shadow-[0_0_10px_rgba(55,19,236,0.5)]"></div>
</div>
</header>
<!-- Main Content Scroll Area -->
<main class="flex-1 overflow-y-auto px-6 py-4 pb-32 space-y-8 scrollbar-hide">
<!-- Hero Title -->
<div class="space-y-2">
<h1 class="text-3xl font-bold bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">Define your goals</h1>
<p class="text-slate-500 dark:text-slate-400 text-sm leading-relaxed">
                    Personalize your NEX AI experience. We'll use this to optimize your profile visibility.
                </p>
</div>
<!-- Section 1: Why are you joining? (Single Select List) -->
<section class="space-y-4">
<h2 class="text-sm font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
<span class="material-icons text-base text-primary">rocket_launch</span>
                    Primary Objective
                </h2>
<div class="grid gap-3">
<!-- Option 1: Selected State -->
<label class="relative group cursor-pointer">
<input checked="" class="peer sr-only" name="objective" type="radio"/>
<div class="flex items-center p-4 rounded-xl border-2 border-primary bg-primary/10 dark:bg-primary/20 transition-all duration-300">
<div class="flex-1">
<h3 class="font-semibold text-slate-900 dark:text-white">Get hired full-time</h3>
<p class="text-xs text-slate-500 dark:text-slate-300 mt-1">Looking for new opportunities at top AI firms.</p>
</div>
<div class="w-6 h-6 rounded-full border-2 border-primary bg-primary flex items-center justify-center">
<span class="material-icons text-white text-sm">check</span>
</div>
</div>
</label>
<!-- Option 2: Default State -->
<label class="relative group cursor-pointer">
<input class="peer sr-only" name="objective" type="radio"/>
<div class="flex items-center p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 peer-checked:border-primary peer-checked:bg-primary/10 transition-all duration-300">
<div class="flex-1">
<h3 class="font-semibold text-slate-900 dark:text-white">Get more clients</h3>
<p class="text-xs text-slate-500 dark:text-slate-400 mt-1">Freelancing or agency work.</p>
</div>
<div class="w-6 h-6 rounded-full border-2 border-slate-300 dark:border-slate-600 peer-checked:border-primary peer-checked:bg-primary flex items-center justify-center">
<span class="hidden peer-checked:block material-icons text-white text-sm">check</span>
</div>
</div>
</label>
<!-- Option 3: Default State -->
<label class="relative group cursor-pointer">
<input class="peer sr-only" name="objective" type="radio"/>
<div class="flex items-center p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 peer-checked:border-primary peer-checked:bg-primary/10 transition-all duration-300">
<div class="flex-1">
<h3 class="font-semibold text-slate-900 dark:text-white">Network with peers</h3>
<p class="text-xs text-slate-500 dark:text-slate-400 mt-1">Connect with other AI professionals.</p>
</div>
<div class="w-6 h-6 rounded-full border-2 border-slate-300 dark:border-slate-600 peer-checked:border-primary peer-checked:bg-primary flex items-center justify-center">
<span class="hidden peer-checked:block material-icons text-white text-sm">check</span>
</div>
</div>
</label>
</div>
</section>
<!-- Section 2: Who should discover you? (Multi-Select Chips) -->
<section class="space-y-4">
<h2 class="text-sm font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
<span class="material-icons text-base text-primary">visibility</span>
                    Target Audience
                </h2>
<div class="flex flex-wrap gap-3">
<!-- Selected Chip -->
<label class="cursor-pointer">
<input checked="" class="peer sr-only" type="checkbox"/>
<span class="inline-flex items-center px-4 py-2.5 rounded-full border border-primary bg-primary text-white text-sm font-medium shadow-lg shadow-primary/25 transition-all duration-200 hover:scale-[1.02]">
                            Recruiters
                            <span class="material-icons text-sm ml-2">close</span>
</span>
</label>
<!-- Selected Chip -->
<label class="cursor-pointer">
<input checked="" class="peer sr-only" type="checkbox"/>
<span class="inline-flex items-center px-4 py-2.5 rounded-full border border-primary bg-primary text-white text-sm font-medium shadow-lg shadow-primary/25 transition-all duration-200 hover:scale-[1.02]">
                            Startups
                            <span class="material-icons text-sm ml-2">close</span>
</span>
</label>
<!-- Unselected Chip -->
<label class="cursor-pointer">
<input class="peer sr-only" type="checkbox"/>
<span class="inline-flex items-center px-4 py-2.5 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-slate-700 dark:text-slate-300 text-sm font-medium hover:border-slate-300 dark:hover:border-white/30 transition-all duration-200 peer-checked:bg-primary peer-checked:border-primary peer-checked:text-white">
                            VCs
                        </span>
</label>
<!-- Unselected Chip -->
<label class="cursor-pointer">
<input class="peer sr-only" type="checkbox"/>
<span class="inline-flex items-center px-4 py-2.5 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-slate-700 dark:text-slate-300 text-sm font-medium hover:border-slate-300 dark:hover:border-white/30 transition-all duration-200 peer-checked:bg-primary peer-checked:border-primary peer-checked:text-white">
                            Business Owners
                        </span>
</label>
<!-- Unselected Chip -->
<label class="cursor-pointer">
<input class="peer sr-only" type="checkbox"/>
<span class="inline-flex items-center px-4 py-2.5 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-slate-700 dark:text-slate-300 text-sm font-medium hover:border-slate-300 dark:hover:border-white/30 transition-all duration-200 peer-checked:bg-primary peer-checked:border-primary peer-checked:text-white">
                            CTOs
                        </span>
</label>
<!-- Unselected Chip -->
<label class="cursor-pointer">
<input class="peer sr-only" type="checkbox"/>
<span class="inline-flex items-center px-4 py-2.5 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-slate-700 dark:text-slate-300 text-sm font-medium hover:border-slate-300 dark:hover:border-white/30 transition-all duration-200 peer-checked:bg-primary peer-checked:border-primary peer-checked:text-white">
                            AI Researchers
                        </span>
</label>
</div>
</section>
<!-- Section 3: Primary Action (Horizontal Scroll/Grid) -->
<section class="space-y-4">
<h2 class="text-sm font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
<span class="material-icons text-base text-primary">touch_app</span>
                    Desired Action
                </h2>
<div class="grid grid-cols-2 gap-3">
<label class="cursor-pointer group">
<input checked="" class="peer sr-only" name="action" type="radio"/>
<div class="flex flex-col items-center justify-center p-4 rounded-xl border border-primary bg-primary/10 dark:bg-primary/20 text-center transition-all duration-200">
<span class="material-icons text-primary mb-2">email</span>
<span class="text-sm font-semibold text-primary">Contact Me</span>
</div>
</label>
<label class="cursor-pointer group">
<input class="peer sr-only" name="action" type="radio"/>
<div class="flex flex-col items-center justify-center p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-center transition-all duration-200 group-hover:bg-slate-50 dark:group-hover:bg-white/10 peer-checked:border-primary peer-checked:bg-primary/10 peer-checked:text-primary">
<span class="material-icons text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300 peer-checked:text-primary mb-2 transition-colors">calendar_month</span>
<span class="text-sm font-semibold text-slate-700 dark:text-slate-300 peer-checked:text-primary">Book a Call</span>
</div>
</label>
<label class="cursor-pointer group">
<input class="peer sr-only" name="action" type="radio"/>
<div class="flex flex-col items-center justify-center p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-center transition-all duration-200 group-hover:bg-slate-50 dark:group-hover:bg-white/10 peer-checked:border-primary peer-checked:bg-primary/10 peer-checked:text-primary">
<span class="material-icons text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300 peer-checked:text-primary mb-2 transition-colors">folder_open</span>
<span class="text-sm font-semibold text-slate-700 dark:text-slate-300 peer-checked:text-primary">View Portfolio</span>
</div>
</label>
<label class="cursor-pointer group">
<input class="peer sr-only" name="action" type="radio"/>
<div class="flex flex-col items-center justify-center p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-center transition-all duration-200 group-hover:bg-slate-50 dark:group-hover:bg-white/10 peer-checked:border-primary peer-checked:bg-primary/10 peer-checked:text-primary">
<span class="material-icons text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300 peer-checked:text-primary mb-2 transition-colors">language</span>
<span class="text-sm font-semibold text-slate-700 dark:text-slate-300 peer-checked:text-primary">Visit Website</span>
</div>
</label>
</div>
</section>
</main>
<!-- Sticky Footer -->
<footer class="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-background-light via-background-light to-transparent dark:from-background-dark dark:via-background-dark dark:to-transparent z-30">
<button class="w-full py-4 bg-primary hover:bg-primary/90 text-white font-semibold rounded-xl shadow-lg shadow-primary/40 flex items-center justify-center gap-2 transition-all active:scale-[0.98]">
                Continue
                <span class="material-icons text-sm">arrow_forward</span>
</button>
</footer>
<!-- Decorative background elements (Abstract glow) -->
<div class="absolute top-0 right-0 -mr-20 -mt-20 w-64 h-64 bg-primary/20 rounded-full blur-[100px] pointer-events-none opacity-50"></div>
<div class="absolute bottom-0 left-0 -ml-20 -mb-20 w-80 h-80 bg-purple-500/10 rounded-full blur-[100px] pointer-events-none opacity-30"></div>
</div>
</body></html>

<!-- NEX AI Signup 5: Socials -->
<!DOCTYPE html>

<html class="dark" lang="en"><head>
<meta charset="utf-8"/>
<meta content="width=device-width, initial-scale=1.0" name="viewport"/>
<title>NEX AI Signup 5: Socials</title>
<script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&amp;display=swap" rel="stylesheet"/>
<link href="https://fonts.googleapis.com/icon?family=Material+Icons" rel="stylesheet"/>
<link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=swap" rel="stylesheet"/>
<script id="tailwind-config">
        tailwind.config = {
            darkMode: "class",
            theme: {
                extend: {
                    colors: {
                        "primary": "#3713ec",
                        "primary-hover": "#2c0fb8",
                        "background-light": "#f6f6f8",
                        "background-dark": "#131022",
                    },
                    fontFamily: {
                        "display": ["Inter", "sans-serif"]
                    },
                    borderRadius: {"DEFAULT": "0.25rem", "lg": "0.5rem", "xl": "0.75rem", "full": "9999px"},
                },
            },
        }
    </script>
<style>
        /* Custom scrollbar for webkit browsers */
        ::-webkit-scrollbar {
            width: 6px;
        }
        ::-webkit-scrollbar-track {
            background: transparent;
        }
        ::-webkit-scrollbar-thumb {
            background-color: #334155;
            border-radius: 20px;
        }
    </style>
<style>
    body {
      min-height: max(884px, 100dvh);
    }
  </style>
  </head>
<body class="bg-background-light dark:bg-background-dark text-slate-800 dark:text-white font-display min-h-screen flex justify-center items-center p-0 sm:p-4">
<!-- Mobile Container -->
<div class="w-full max-w-md h-screen sm:h-[844px] sm:rounded-[2.5rem] bg-background-light dark:bg-background-dark relative overflow-hidden shadow-2xl flex flex-col sm:border sm:border-slate-800/50">
<!-- Background decorative elements -->
<div class="absolute top-0 right-0 w-64 h-64 bg-primary/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>
<div class="absolute bottom-0 left-0 w-48 h-48 bg-primary/20 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2 pointer-events-none"></div>
<!-- Header Section -->
<div class="px-6 pt-12 pb-4 z-10 flex-shrink-0">
<!-- Navigation & Progress -->
<div class="flex items-center justify-between mb-6">
<button class="w-10 h-10 flex items-center justify-center rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors">
<span class="material-icons text-slate-600 dark:text-slate-300">arrow_back</span>
</button>
<div class="flex-1 mx-6">
<div class="flex justify-between text-xs font-medium text-slate-500 mb-2">
<span>Step 5 of 6</span>
<span class="text-primary font-semibold">83%</span>
</div>
<div class="h-1.5 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
<div class="h-full bg-primary w-5/6 rounded-full"></div>
</div>
</div>
</div>
<!-- Title Area -->
<h1 class="text-2xl sm:text-3xl font-bold mb-2 tracking-tight">Social Presence</h1>
<p class="text-slate-500 dark:text-slate-400 text-sm">Connect your professional footprint to boost your NEX score visibility.</p>
</div>
<!-- Scrollable Form Content -->
<div class="flex-1 overflow-y-auto px-6 py-2 z-10 scrollbar-hide">
<form class="space-y-8">
<!-- Section: Main Profile Links -->
<div class="space-y-4">
<label class="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                        Primary Links
                    </label>
<!-- LinkedIn Input (Pre-filled style) -->
<div class="group relative">
<div class="absolute left-3 top-1/2 -translate-y-1/2 text-[#0077b5]">
<svg class="w-5 h-5 fill-current" viewbox="0 0 24 24"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"></path></svg>
</div>
<input class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl py-3.5 pl-12 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all placeholder-slate-400 dark:text-white" placeholder="LinkedIn Profile URL" type="text"/>
<div class="absolute right-3 top-1/2 -translate-y-1/2">
<span class="material-icons text-green-500 text-base opacity-0 group-focus-within:opacity-100 transition-opacity">check_circle</span>
</div>
</div>
<!-- GitHub Input -->
<div class="relative">
<div class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-800 dark:text-white">
<svg class="w-5 h-5 fill-current" viewbox="0 0 24 24"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"></path></svg>
</div>
<input class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl py-3.5 pl-12 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all placeholder-slate-400 dark:text-white" placeholder="GitHub Profile URL" type="text"/>
</div>
<!-- Dynamic Add Link Row -->
<div class="flex gap-2">
<div class="relative w-1/3">
<select class="w-full appearance-none bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl py-3.5 pl-3 pr-8 text-sm text-slate-700 dark:text-white focus:outline-none focus:border-primary">
<option>Website</option>
<option>Dribbble</option>
<option>Twitter/X</option>
<option>Behance</option>
</select>
<div class="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-slate-500">
<span class="material-icons text-sm">expand_more</span>
</div>
</div>
<div class="relative flex-1">
<input class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl py-3.5 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all placeholder-slate-400 dark:text-white" placeholder="https://..." type="text"/>
</div>
</div>
<button class="flex items-center text-xs font-semibold text-primary hover:text-primary-hover transition-colors mt-2 pl-1" type="button">
<span class="material-icons text-sm mr-1">add</span>
                        Add another link
                    </button>
</div>
<!-- Divider -->
<div class="h-px bg-slate-200 dark:bg-slate-800 w-full my-6"></div>
<!-- Section: Location -->
<div class="space-y-4">
<div class="flex justify-between items-center">
<label class="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                            Location
                        </label>
<button class="flex items-center text-xs font-medium text-primary hover:text-primary-hover transition-colors" type="button">
<span class="material-icons text-sm mr-1">my_location</span>
                            Use Current
                        </button>
</div>
<!-- Map/Location Visual Hint -->
<div class="relative h-24 w-full rounded-xl overflow-hidden bg-slate-800 border border-slate-800 group">
<!-- Abstract map gradient background -->
<div class="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-slate-700 via-slate-900 to-black opacity-80" data-alt="Abstract dark map pattern representing location context"></div>
<!-- Stylized Map Image placeholder -->
<img class="absolute inset-0 w-full h-full object-cover opacity-20 mix-blend-overlay" data-alt="Blurred dark map view" data-location="World Map" src="https://lh3.googleusercontent.com/aida-public/AB6AXuD5X3XTAjQOPFYd_7SmU5piysrup3bebfyqX8a9v8HDMSa5ILNYXju-XPm0F_fAXV7SsHwBeQuvEMlBQ6s8yZleCfHCIuumrnUTbvNIRbKqqV4QK1GOkdb3VntkV-VJKj0aGtMJ8Ff_MEcOEClkoAGy0i_S9u2_7_4fp7BmQa0-WroAhYfZlnp05anhMloTcLBe_7rv5G5UtYJc-3b2-B0Mc3HOh3n0ZXE6SvYaWjQ8P3bVcoPvtp4XJhnBiN7mv1TtJYJvV-MlB6Be"/>
<div class="absolute inset-0 flex items-center justify-center pointer-events-none">
<div class="bg-primary/20 backdrop-blur-sm px-4 py-2 rounded-lg border border-primary/30 flex items-center gap-2">
<div class="w-2 h-2 rounded-full bg-primary animate-pulse"></div>
<span class="text-xs text-white font-medium tracking-wide">Select your base</span>
</div>
</div>
</div>
<div class="grid grid-cols-2 gap-3">
<div class="relative">
<label class="block text-[10px] uppercase font-bold text-slate-400 mb-1 ml-1">City</label>
<input class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all placeholder-slate-400 dark:text-white" placeholder="San Francisco" type="text"/>
</div>
<div class="relative">
<label class="block text-[10px] uppercase font-bold text-slate-400 mb-1 ml-1">Country</label>
<div class="relative">
<input class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all placeholder-slate-400 dark:text-white pr-10" placeholder="USA" type="text"/>
<span class="absolute right-3 top-1/2 -translate-y-1/2 text-lg">🇺🇸</span>
</div>
</div>
</div>
</div>
<!-- Spacer for keyboard -->
<div class="h-24"></div>
</form>
</div>
<!-- Footer / Action Area -->
<div class="p-6 bg-background-light dark:bg-background-dark bg-opacity-95 backdrop-blur-sm border-t border-slate-200 dark:border-slate-800 z-20 absolute bottom-0 w-full">
<button class="w-full bg-primary hover:bg-primary-hover text-white py-4 rounded-xl font-semibold text-base shadow-lg shadow-primary/25 transition-all transform active:scale-[0.98] flex justify-center items-center group">
                Continue
                <span class="material-icons ml-2 text-sm group-hover:translate-x-1 transition-transform">arrow_forward</span>
</button>
<div class="mt-4 text-center">
<a class="text-sm text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors font-medium" href="#">Skip for now</a>
</div>
</div>
</div>
</body></html>

<!-- NEX AI Signup 4: Style -->
<!DOCTYPE html>

<html class="dark" lang="en"><head>
<meta charset="utf-8"/>
<meta content="width=device-width, initial-scale=1.0" name="viewport"/>
<title>NEX AI Signup 4: Style</title>
<link href="https://fonts.googleapis.com" rel="preconnect"/>
<link crossorigin="" href="https://fonts.gstatic.com" rel="preconnect"/>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&amp;display=swap" rel="stylesheet"/>
<link href="https://fonts.googleapis.com/icon?family=Material+Icons+Outlined" rel="stylesheet"/>
<link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=swap" rel="stylesheet"/>
<script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
<script id="tailwind-config">
        tailwind.config = {
            darkMode: "class",
            theme: {
                extend: {
                    colors: {
                        "primary": "#3713ec",
                        "background-light": "#f6f6f8",
                        "background-dark": "#131022",
                    },
                    fontFamily: {
                        "display": ["Inter", "sans-serif"]
                    },
                    borderRadius: {"DEFAULT": "0.25rem", "lg": "0.5rem", "xl": "0.75rem", "full": "9999px"},
                },
            },
        }
    </script>
<style>
    body {
      min-height: max(884px, 100dvh);
    }
  </style>
  </head>
<body class="bg-background-light dark:bg-background-dark font-display text-slate-800 dark:text-slate-100 min-h-screen flex items-center justify-center p-4 selection:bg-primary selection:text-white">
<!-- Mobile Container -->
<div class="w-full max-w-sm h-full mx-auto flex flex-col relative min-h-[800px]">
<!-- Header Section -->
<header class="flex flex-col gap-6 mb-4">
<!-- Navigation & Progress -->
<div class="flex items-center justify-between">
<button class="p-2 -ml-2 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors text-slate-500 dark:text-slate-400">
<span class="material-icons-outlined text-xl">arrow_back</span>
</button>
<div class="flex gap-1">
<div class="h-1.5 w-8 rounded-full bg-primary"></div>
<div class="h-1.5 w-8 rounded-full bg-primary"></div>
<div class="h-1.5 w-8 rounded-full bg-primary"></div>
<div class="h-1.5 w-8 rounded-full bg-primary"></div>
<div class="h-1.5 w-8 rounded-full bg-slate-300 dark:bg-slate-700"></div>
<div class="h-1.5 w-8 rounded-full bg-slate-300 dark:bg-slate-700"></div>
</div>
</div>
<!-- Title -->
<div class="space-y-2">
<h1 class="text-2xl font-semibold tracking-tight">Define your aesthetic</h1>
<p class="text-sm text-slate-500 dark:text-slate-400">Choose the visual language for your AI-generated professional profile.</p>
</div>
</header>
<!-- Main Content (Scrollable) -->
<main class="flex-1 overflow-y-auto pb-24 no-scrollbar space-y-8">
<!-- Vibe Grid Selection -->
<section>
<div class="flex items-center justify-between mb-4">
<h2 class="text-xs uppercase tracking-wider font-semibold text-slate-400 dark:text-slate-500">Pick your vibe</h2>
<span class="text-xs text-primary font-medium">1 Selected</span>
</div>
<div class="grid grid-cols-2 gap-4">
<!-- Card 1: Selected State -->
<div class="group relative aspect-[4/5] rounded-xl overflow-hidden cursor-pointer ring-2 ring-primary ring-offset-2 ring-offset-background-light dark:ring-offset-background-dark transition-all">
<img alt="Minimalist abstract white geometric shapes" class="absolute inset-0 w-full h-full object-cover" data-alt="Minimalist abstract white geometric shapes" src="https://lh3.googleusercontent.com/aida-public/AB6AXuBkmcRq-i5N1qYVLMo0nKd7yG7I04dRpV2QbabpUgYXwJxOpz8JTQzX7GVSBI0mi4o71sv0E-yprV5fI8SXMECvKNG0JrAjYxS5H2e31PjGxnVU2JSK9u8dHVynZlCxByNJ70G6KQ0HP8NF3OGruwHr2jzh-F5PSrtS17bD1FKLTXrRhE4gTvoA1seobwoKWR3DXoRSd1zWUHjsvl4aDGRTyDnuvAFCv2Cxrng40jZkxkg28gKNm4MApwcL8T-gU3eUP6nLy3PQi1RG"/>
<div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"></div>
<div class="absolute bottom-3 left-3">
<span class="text-white font-medium text-sm block">Minimalist</span>
<span class="text-white/60 text-xs">Clean &amp; airy</span>
</div>
<div class="absolute top-3 right-3 bg-primary text-white rounded-full p-1 shadow-lg">
<span class="material-icons-outlined text-sm">check</span>
</div>
</div>
<!-- Card 2 -->
<div class="group relative aspect-[4/5] rounded-xl overflow-hidden cursor-pointer opacity-60 hover:opacity-100 transition-all border border-transparent hover:border-slate-500">
<img alt="Futuristic dark neon cyber abstract pattern" class="absolute inset-0 w-full h-full object-cover" data-alt="Futuristic dark neon cyber abstract pattern" src="https://lh3.googleusercontent.com/aida-public/AB6AXuDN0VpQKTpduzweHgAb2ak_0o-0BnJAaSt8lYHgNaoeCBsN63NXsY1gVbiLUzBsQK5bP7JI4Lm8VZz7bHHr6fcYZ5tMKLYh6HdYowv50RsjUIDpegCCGaW0VmkN42AaOt9UdPNl-BY2CyaXwmkruw1lWFRO2zIusQejofouVEXd6lVguucTDsje6538nR2LE2GhN2dAjL_eE1jX7gnkAxpGcO3zb7HKLk2ia_8fOqVrj2sqIXyUP2DQSr-1AYiZ-I2wyCZiFbhzGecn"/>
<div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"></div>
<div class="absolute bottom-3 left-3">
<span class="text-white font-medium text-sm block">Futurist</span>
<span class="text-white/60 text-xs">Bold &amp; neon</span>
</div>
</div>
<!-- Card 3 -->
<div class="group relative aspect-[4/5] rounded-xl overflow-hidden cursor-pointer opacity-60 hover:opacity-100 transition-all border border-transparent hover:border-slate-500">
<img alt="Executive premium navy and gold textures" class="absolute inset-0 w-full h-full object-cover" data-alt="Executive premium navy and gold textures" src="https://lh3.googleusercontent.com/aida-public/AB6AXuAvcm2f5v9khs1dWegA-GBLgnO_xmgdzc1kaXEuuedn7pwuhwTjakWHzOk0-VdDh1COf0cnt3aNELcojcS3X5OlviIJzIFS-HUUV660U61XvSARimxghVojOM8vmlJAHmgSGRHmi4ecN7WxcirwfKk8XB0O6dtZ8KrxY2turwz3qMZ5xglWcnP4-FMXpI_N4RoZGtSqi8lweZku6pFZN7gfTtrReI-lGfFMHWrXMatM3FXvoVT1ONc-C75rKM3lfYtfY92rxpSkDo99"/>
<div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"></div>
<div class="absolute bottom-3 left-3">
<span class="text-white font-medium text-sm block">Executive</span>
<span class="text-white/60 text-xs">Serif &amp; gold</span>
</div>
</div>
<!-- Card 4 -->
<div class="group relative aspect-[4/5] rounded-xl overflow-hidden cursor-pointer opacity-60 hover:opacity-100 transition-all border border-transparent hover:border-slate-500">
<img alt="Creative fluid colorful artistic shapes" class="absolute inset-0 w-full h-full object-cover" data-alt="Creative fluid colorful artistic shapes" src="https://lh3.googleusercontent.com/aida-public/AB6AXuA7BbJ-mb3TOjb0h56CzWNo98LNuTPG0lXFb5ltNuKnbWQUnG51qi-PmWyfEcVb5sLEpJKFD7b3kcc8JX0vstBw8ZJxhrSRa5Y_eSHUmPWH1foHH7TQa9xYvPqWmV1KV4nv62PMb0UjZPrLI6cMvOJ_8GFXo3tdPH7iZvpCh0yL8mZgeran9nwt-wgl27aI-XFsgzgwEgz7m0xTGpyU1YOjWQRDIZywIw1v95L4_ab5ZKr9yrnAl_KuRMwvxGt8SHFTrTQPPw61-sJQ"/>
<div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"></div>
<div class="absolute bottom-3 left-3">
<span class="text-white font-medium text-sm block">Creative</span>
<span class="text-white/60 text-xs">Fluid &amp; wild</span>
</div>
</div>
</div>
</section>
<!-- Interface Mode -->
<section>
<h2 class="text-xs uppercase tracking-wider font-semibold text-slate-400 dark:text-slate-500 mb-4">Interface Mode</h2>
<div class="flex p-1 bg-slate-200 dark:bg-white/5 rounded-lg relative">
<!-- Background slider simulation (static for this demo) -->
<div class="absolute left-1 top-1 bottom-1 w-[32%] bg-white dark:bg-slate-700 shadow-sm rounded border border-slate-100 dark:border-slate-600 z-0"></div>
<button class="flex-1 relative z-10 py-2.5 text-sm font-medium text-slate-900 dark:text-white text-center rounded-md">
                        Dark
                    </button>
<button class="flex-1 relative z-10 py-2.5 text-sm font-medium text-slate-500 dark:text-slate-400 text-center rounded-md hover:text-slate-700 dark:hover:text-slate-200 transition-colors">
                        Light
                    </button>
<button class="flex-1 relative z-10 py-2.5 text-sm font-medium text-slate-500 dark:text-slate-400 text-center rounded-md hover:text-slate-700 dark:hover:text-slate-200 transition-colors">
                        Auto
                    </button>
</div>
</section>
<!-- Profile Energy -->
<section>
<div class="flex justify-between items-end mb-4">
<h2 class="text-xs uppercase tracking-wider font-semibold text-slate-400 dark:text-slate-500">Profile Energy</h2>
<span class="text-xs text-primary/80">Balanced</span>
</div>
<div class="relative pt-6 pb-2 px-2">
<!-- Range Track -->
<div class="h-2 bg-slate-200 dark:bg-white/10 rounded-full w-full relative">
<div class="absolute top-0 left-0 bottom-0 w-1/2 bg-primary/40 rounded-full"></div>
</div>
<!-- Nodes -->
<div class="absolute top-4 left-0 w-full flex justify-between px-[2px]">
<!-- Node 1 -->
<div class="flex flex-col items-center gap-2 cursor-pointer group">
<div class="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-600 group-hover:border-primary transition-colors flex items-center justify-center">
<div class="w-2 h-2 rounded-full bg-transparent"></div>
</div>
<span class="text-[10px] uppercase font-semibold text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300">Calm</span>
</div>
<!-- Node 2 (Active) -->
<div class="flex flex-col items-center gap-2 cursor-pointer">
<div class="w-6 h-6 rounded-full bg-background-light dark:bg-background-dark border-2 border-primary shadow-[0_0_10px_rgba(55,19,236,0.5)] z-10 flex items-center justify-center">
<div class="w-2.5 h-2.5 rounded-full bg-primary"></div>
</div>
<span class="text-[10px] uppercase font-semibold text-primary">Balanced</span>
</div>
<!-- Node 3 -->
<div class="flex flex-col items-center gap-2 cursor-pointer group">
<div class="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-600 group-hover:border-primary transition-colors flex items-center justify-center">
<div class="w-2 h-2 rounded-full bg-transparent"></div>
</div>
<span class="text-[10px] uppercase font-semibold text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300">Dynamic</span>
</div>
</div>
</div>
</section>
</main>
<!-- Fixed Footer CTA -->
<footer class="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-background-light dark:from-background-dark to-transparent pt-12">
<button class="w-full bg-primary hover:bg-primary/90 text-white font-medium py-4 rounded-xl shadow-lg shadow-primary/25 transition-all active:scale-[0.98] flex items-center justify-center gap-2">
                Continue to Content
                <span class="material-icons-outlined text-lg">arrow_forward</span>
</button>
</footer>
</div>
</body></html>

<!-- NEX AI Signup 6: Finalize -->
<!DOCTYPE html>

<html class="dark" lang="en"><head>
<meta charset="utf-8"/>
<meta content="width=device-width, initial-scale=1.0" name="viewport"/>
<title>NEX AI Signup 6: Finalize</title>
<script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&amp;display=swap" rel="stylesheet"/>
<link href="https://fonts.googleapis.com/icon?family=Material+Icons" rel="stylesheet"/>
<link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=swap" rel="stylesheet"/>
<script id="tailwind-config">
        tailwind.config = {
            darkMode: "class",
            theme: {
                extend: {
                    colors: {
                        "primary": "#3713ec",
                        "primary-hover": "#2c0fb3",
                        "background-light": "#f6f6f8",
                        "background-dark": "#131022",
                        "surface-dark": "#1e1b2e", // Slightly lighter for cards
                        "surface-hover": "#26233a",
                    },
                    fontFamily: {
                        "display": ["Inter", "sans-serif"]
                    },
                    borderRadius: {"DEFAULT": "0.25rem", "lg": "0.5rem", "xl": "0.75rem", "2xl": "1rem", "full": "9999px"},
                    backgroundImage: {
                        'mesh-gradient': 'radial-gradient(circle at 15% 50%, rgba(55, 19, 236, 0.15), transparent 25%), radial-gradient(circle at 85% 30%, rgba(55, 19, 236, 0.10), transparent 25%)',
                    }
                },
            },
        }
    </script>
<style>
        /* Custom toggle switch styles for clean implementation */
        .toggle-checkbox:checked {
            right: 0;
            border-color: #3713ec;
        }
        .toggle-checkbox:checked + .toggle-label {
            background-color: #3713ec;
        }
        
        /* Custom radio styles */
        .radio-custom:checked + div {
            border-color: #3713ec;
            background-color: rgba(55, 19, 236, 0.1);
        }
        .radio-custom:checked + div .radio-circle {
            background-color: #3713ec;
            border-color: #3713ec;
        }
        .radio-custom:checked + div .radio-circle-inner {
            opacity: 1;
        }

        /* Subtle scrollbar hiding for clean mobile look */
        .no-scrollbar::-webkit-scrollbar {
            display: none;
        }
        .no-scrollbar {
            -ms-overflow-style: none;
            scrollbar-width: none;
        }
    </style>
<style>
    body {
      min-height: max(884px, 100dvh);
    }
  </style>
  </head>
<body class="bg-background-light dark:bg-background-dark font-display text-gray-900 dark:text-white min-h-screen flex justify-center overflow-hidden relative">
<!-- Abstract Background Mesh -->
<div class="absolute inset-0 z-0 bg-mesh-gradient pointer-events-none" data-alt="Abstract subtle mesh gradient background with deep blue hues"></div>
<!-- Phone Container -->
<main class="w-full max-w-md h-full min-h-screen relative z-10 flex flex-col justify-between px-6 py-8">
<!-- Top Section -->
<div class="flex-shrink-0">
<!-- Progress Bar -->
<div class="mb-8">
<div class="flex justify-between items-end mb-2">
<span class="text-xs font-medium text-gray-400 uppercase tracking-wider">Step 6 of 6</span>
<span class="text-xs font-bold text-primary">Finalize</span>
</div>
<div class="h-1.5 w-full bg-gray-200 dark:bg-gray-800 rounded-full overflow-hidden">
<div class="h-full bg-primary rounded-full w-full"></div>
</div>
</div>
<!-- Header -->
<header class="mb-8">
<h1 class="text-3xl font-bold mb-2 tracking-tight">AI &amp; Privacy</h1>
<p class="text-gray-500 dark:text-gray-400 leading-relaxed">Customize how NEX AI interacts with your profile data and set your visibility.</p>
</header>
<!-- AI Permissions Card -->
<div class="bg-white dark:bg-surface-dark rounded-xl p-1 shadow-sm border border-gray-100 dark:border-white/5 mb-6">
<!-- Toggle Item 1 -->
<div class="flex items-center justify-between p-4 border-b border-gray-100 dark:border-white/5 last:border-0">
<div class="pr-4">
<h3 class="font-semibold text-sm mb-1">Smart Enhancement</h3>
<p class="text-xs text-gray-500 dark:text-gray-400">Allow AI to suggest real-time profile improvements.</p>
</div>
<div class="relative inline-block w-12 mr-2 align-middle select-none transition duration-200 ease-in">
<input class="toggle-checkbox absolute block w-6 h-6 rounded-full bg-white border-4 border-gray-300 dark:border-gray-600 appearance-none cursor-pointer transition-all duration-300 checked:translate-x-6 checked:border-primary" id="toggle1" name="toggle" type="checkbox"/>
<label class="toggle-label block overflow-hidden h-6 rounded-full bg-gray-300 dark:bg-gray-700 cursor-pointer transition-colors duration-300" for="toggle1"></label>
</div>
</div>
<!-- Toggle Item 2 -->
<div class="flex items-center justify-between p-4 border-b border-gray-100 dark:border-white/5 last:border-0">
<div class="pr-4">
<h3 class="font-semibold text-sm mb-1">Search Optimization</h3>
<p class="text-xs text-gray-500 dark:text-gray-400">Boost your ranking in recruiter and network searches.</p>
</div>
<div class="relative inline-block w-12 mr-2 align-middle select-none transition duration-200 ease-in">
<input checked="" class="toggle-checkbox absolute block w-6 h-6 rounded-full bg-white border-4 border-gray-300 dark:border-gray-600 appearance-none cursor-pointer transition-all duration-300 checked:translate-x-6 checked:border-primary" id="toggle2" name="toggle" type="checkbox"/>
<label class="toggle-label block overflow-hidden h-6 rounded-full bg-gray-300 dark:bg-gray-700 cursor-pointer transition-colors duration-300" for="toggle2"></label>
</div>
</div>
<!-- Toggle Item 3 -->
<div class="flex items-center justify-between p-4 last:border-0">
<div class="pr-4">
<h3 class="font-semibold text-sm mb-1">Data Training</h3>
<p class="text-xs text-gray-500 dark:text-gray-400">Contribute anonymous usage data to improve models.</p>
</div>
<div class="relative inline-block w-12 mr-2 align-middle select-none transition duration-200 ease-in">
<input class="toggle-checkbox absolute block w-6 h-6 rounded-full bg-white border-4 border-gray-300 dark:border-gray-600 appearance-none cursor-pointer transition-all duration-300 checked:translate-x-6 checked:border-primary" id="toggle3" name="toggle" type="checkbox"/>
<label class="toggle-label block overflow-hidden h-6 rounded-full bg-gray-300 dark:bg-gray-700 cursor-pointer transition-colors duration-300" for="toggle3"></label>
</div>
</div>
</div>
<!-- Visibility Section -->
<div class="mb-6">
<h2 class="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3 pl-1">Profile Visibility</h2>
<div class="space-y-3">
<!-- Radio Option 1 -->
<label class="cursor-pointer group relative block">
<input checked="" class="peer sr-only radio-custom" name="visibility" type="radio" value="public"/>
<div class="flex items-center p-4 bg-white dark:bg-surface-dark rounded-xl border border-transparent group-hover:border-primary/30 peer-checked:border-primary transition-all duration-200">
<div class="flex-shrink-0 mr-4">
<div class="w-5 h-5 rounded-full border-2 border-gray-400 dark:border-gray-500 radio-circle flex items-center justify-center transition-colors">
<div class="w-2.5 h-2.5 rounded-full bg-white opacity-0 radio-circle-inner transition-opacity"></div>
</div>
</div>
<div class="flex-1">
<div class="flex items-center justify-between">
<h3 class="font-semibold text-sm">Public</h3>
<span class="material-icons text-gray-400 text-sm">public</span>
</div>
<p class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Visible to everyone on and off NEX AI.</p>
</div>
</div>
</label>
<!-- Radio Option 2 -->
<label class="cursor-pointer group relative block">
<input class="peer sr-only radio-custom" name="visibility" type="radio" value="network"/>
<div class="flex items-center p-4 bg-white dark:bg-surface-dark rounded-xl border border-transparent group-hover:border-primary/30 peer-checked:border-primary transition-all duration-200">
<div class="flex-shrink-0 mr-4">
<div class="w-5 h-5 rounded-full border-2 border-gray-400 dark:border-gray-500 radio-circle flex items-center justify-center transition-colors">
<div class="w-2.5 h-2.5 rounded-full bg-white opacity-0 radio-circle-inner transition-opacity"></div>
</div>
</div>
<div class="flex-1">
<div class="flex items-center justify-between">
<h3 class="font-semibold text-sm">Network Only</h3>
<span class="material-icons text-gray-400 text-sm">group</span>
</div>
<p class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Visible only to your connections.</p>
</div>
</div>
</label>
<!-- Radio Option 3 -->
<label class="cursor-pointer group relative block">
<input class="peer sr-only radio-custom" name="visibility" type="radio" value="private"/>
<div class="flex items-center p-4 bg-white dark:bg-surface-dark rounded-xl border border-transparent group-hover:border-primary/30 peer-checked:border-primary transition-all duration-200">
<div class="flex-shrink-0 mr-4">
<div class="w-5 h-5 rounded-full border-2 border-gray-400 dark:border-gray-500 radio-circle flex items-center justify-center transition-colors">
<div class="w-2.5 h-2.5 rounded-full bg-white opacity-0 radio-circle-inner transition-opacity"></div>
</div>
</div>
<div class="flex-1">
<div class="flex items-center justify-between">
<h3 class="font-semibold text-sm">Private</h3>
<span class="material-icons text-gray-400 text-sm">lock</span>
</div>
<p class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Hidden from search, invite only.</p>
</div>
</div>
</label>
</div>
</div>
</div>
<!-- Bottom Action -->
<div class="flex-shrink-0 pt-4 pb-6">
<button class="w-full bg-primary hover:bg-primary-hover text-white font-semibold py-4 px-6 rounded-xl shadow-lg shadow-primary/25 active:scale-[0.98] transition-all duration-200 flex items-center justify-center group">
<span>Complete Signup</span>
<span class="material-icons ml-2 text-sm group-hover:translate-x-1 transition-transform">arrow_forward</span>
</button>
<p class="text-center text-[10px] text-gray-500 mt-4">By completing signup, you agree to our Terms of Service &amp; Privacy Policy.</p>
</div>
</main>
</body></html>