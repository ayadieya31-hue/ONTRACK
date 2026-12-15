// Helper file containing initial rich Study Sets for OnTrack
export function getInitialStudySets() {
  return [
    {
      title: 'Cellular Respiration & ATP Synthesis',
      course: 'Biology 101',
      description:
        'Comprehensive study guide covering Glycolysis, the Citric Acid Cycle, and the Electron Transport Chain.',
      color: 'lavender',
      icon: '🧬',
      type: 'study-set',
      notes: `# Cellular Respiration & ATP Synthesis

## 1. Executive Overview
Cellular respiration is the catabolic pathway by which organic molecules (primarily glucose) are broken down to produce adenosine triphosphate (ATP), the universal chemical energy currency of cells.

The overall chemical equation:
$$\\text{C}_6\\text{H}_{12}\\text{O}_6 + 6\\text{O}_2 \\rightarrow 6\\text{CO}_2 + 6\\text{H}_2\\text{O} + 30\\text{--}32\\text{ ATP}$$

---

## 2. The Four Stages of Respiration

### Stage 1: Glycolysis
- **Location:** Cytoplasm (cytosol).
- **Oxygen Requirement:** Anaerobic (does not require $O_2$).
- **Inputs:** 1 Glucose ($C_6$), 2 $NAD^+$, 2 ATP (activation energy).
- **Outputs:** 2 Pyruvate ($C_3$), 2 Net ATP (via substrate-level phosphorylation), 2 NADH.
- **Key Enzyme:** Phosphofructokinase (PFK) — allosterically regulated rate-limiting step.

### Stage 2: Pyruvate Oxidation (Link Reaction)
- **Location:** Mitochondrial matrix.
- **Process:** Each pyruvate loses a carbon as $CO_2$, is oxidized to reduce $NAD^+$ to NADH, and attaches to Coenzyme A.
- **Outputs per Glucose:** 2 Acetyl-CoA ($C_2$), 2 $CO_2$, 2 NADH.

### Stage 3: The Citric Acid (Krebs) Cycle
- **Location:** Mitochondrial matrix.
- **Cycle Mechanism:** Acetyl-CoA ($2C$) combines with Oxaloacetate ($4C$) to form Citrate ($6C$). Through successive oxidations and decarboxylations, oxaloacetate is regenerated.
- **Yield per Turn (2 turns per glucose):**
  - $3\\text{ NADH}$ (6 total per glucose)
  - $1\\text{ FADH}_2$ (2 total per glucose)
  - $1\\text{ ATP/GTP}$ (2 total per glucose)
  - $2\\text{ CO}_2$ (4 total per glucose)

### Stage 4: Oxidative Phosphorylation & Chemiosmosis
- **Location:** Inner mitochondrial membrane (cristae).
- **Electron Transport Chain (ETC):** High-energy electrons from NADH and $FADH_2$ pass through Complexes I–IV.
- **Final Electron Acceptor:** Oxygen ($O_2$), which combines with $H^+$ to form water ($H_2O$).
- **Proton Gradient:** Protons ($H^+$) are pumped from the matrix into the intermembrane space, generating a high electrochemical gradient (proton-motive force).
- **ATP Synthase:** $H^+$ flows back into the matrix through ATP Synthase, rotating the catalytic headpiece to phosphorylate ADP into ATP.

---

## 3. Key Vocabulary Terms
- **Substrate-Level Phosphorylation:** Direct transfer of a phosphate group to ADP from an intermediate substrate.
- **Chemiosmosis:** Coupling of proton gradient dissipation across a membrane to ATP synthesis.
- **Facultative Anaerobe:** Organism that can generate ATP by respiration or fermentation (e.g. yeast).`,
      cards: [
        {
          prompt: 'What is the net ATP yield of Glycolysis per glucose molecule?',
          answer: '2 net ATP (4 produced minus 2 consumed in the energy investment phase).',
          mastered: true,
          starred: false,
          repetitionStage: 2
        },
        {
          prompt: 'Where in eukaryotic cells does Glycolysis occur?',
          answer: 'In the cytosol (cytoplasm) of the cell.',
          mastered: true,
          starred: false,
          repetitionStage: 2
        },
        {
          prompt: 'What is the final electron acceptor in aerobic respiration?',
          answer: 'Oxygen (O2), which accepts electrons and protons to form water (H2O).',
          mastered: false,
          starred: true,
          repetitionStage: 1
        },
        {
          prompt: 'What is the rate-limiting regulatory enzyme in Glycolysis?',
          answer: 'Phosphofructokinase (PFK), which is inhibited by high ATP and citrate.',
          mastered: false,
          starred: false,
          repetitionStage: 1
        },
        {
          prompt: 'Which complex in the Electron Transport Chain receives electrons from FADH2?',
          answer: 'Complex II (Succinate dehydrogenase).',
          mastered: false,
          starred: true,
          repetitionStage: 0
        },
        {
          prompt: 'How does the proton gradient drive ATP synthesis in chemiosmosis?',
          answer:
            'Protons flow down their electrochemical gradient through ATP Synthase, driving rotary catalysis to phosphorylate ADP.',
          mastered: false,
          starred: false,
          repetitionStage: 1
        },
        {
          prompt: 'How many NADH molecules are produced per glucose during the Krebs Cycle?',
          answer: '6 NADH (3 per acetyl-CoA, 2 turns per glucose).',
          mastered: true,
          starred: false,
          repetitionStage: 2
        },
        {
          prompt: 'What molecule does Acetyl-CoA condense with at the start of the Krebs cycle?',
          answer: 'Oxaloacetate (a 4-carbon dicarboxylic acid) to form Citrate (6 carbons).',
          mastered: false,
          starred: false,
          repetitionStage: 1
        },
        {
          prompt: 'What is the difference between substrate-level and oxidative phosphorylation?',
          answer:
            'Substrate-level transfers a phosphate directly from a substrate to ADP; oxidative uses an electron transport chain and chemiosmosis.',
          mastered: true,
          starred: false,
          repetitionStage: 3
        },
        {
          prompt: 'Under anaerobic conditions, what pathway regenerates NAD+ in human muscle cells?',
          answer: 'Lactic acid fermentation (Pyruvate is reduced to Lactate by Lactate Dehydrogenase).',
          mastered: false,
          starred: false,
          repetitionStage: 0
        }
      ],
      quiz: [
        {
          question: 'Which of the following processes occurs entirely in the cytosol of eukaryotic cells?',
          options: ['Glycolysis', 'Citric Acid Cycle', 'Pyruvate Oxidation', 'Oxidative Phosphorylation'],
          answer: 0,
          explanation: 'Glycolysis takes place in the cytosol and does not require membrane-bound organelles or oxygen.'
        },
        {
          question:
            'During oxidative phosphorylation, where do protons (H+) accumulate to establish the electrochemical gradient?',
          options: ['Mitochondrial matrix', 'Intermembrane space', 'Outer membrane', 'Cytoplasm'],
          answer: 1,
          explanation:
            'Protons are pumped from the mitochondrial matrix into the intermembrane space, creating the proton-motive force.'
        },
        {
          question: 'What is the primary evolutionary benefit of having oxygen as the terminal electron acceptor?',
          options: [
            'It is nonpolar and diffuses quickly',
            'It has high electronegativity, maximizing free energy release',
            'It converts directly into ATP',
            'It prevents all fermentation'
          ],
          answer: 1,
          explanation:
            'Oxygen has high electronegativity, enabling a steep electrochemical drop along the ETC that yields maximum ATP.'
        },
        {
          question:
            'If a poison blocks ATP Synthase directly (like oligomycin), what immediately happens to the proton gradient?',
          options: [
            'It collapses completely',
            'It remains high or increases because protons can no longer flow back into the matrix',
            'It reverses direction into the cytoplasm',
            'It transforms into glucose'
          ],
          answer: 1,
          explanation:
            'Because complexes continue pumping protons while ATP Synthase is blocked, protons accumulate until electron transport ceases.'
        },
        {
          question:
            'How many total carbon dioxide (CO2) molecules are released per glucose molecule across all stages of respiration?',
          options: ['2', '4', '6', '12'],
          answer: 2,
          explanation:
            'All 6 carbons of glucose are released as CO2: 2 during Pyruvate oxidation and 4 during the Citric Acid Cycle.'
        }
      ],
      practiceTest: [
        {
          question:
            'A cell is treated with 2,4-Dinitrophenol (DNP), an uncoupler that makes the inner mitochondrial membrane permeable to protons. What will happen to ATP yield and oxygen consumption?',
          options: [
            'ATP yield decreases, oxygen consumption increases or stays high',
            'ATP yield increases, oxygen consumption decreases',
            'Both ATP yield and oxygen consumption increase',
            'Both ATP yield and oxygen consumption drop to zero'
          ],
          answer: 0,
          explanation:
            'Uncouplers dissipate the proton gradient as heat without generating ATP, while the ETC ramps up oxygen consumption trying to re-establish the gradient.'
        },
        {
          question: 'Which enzyme catalyzes the committed, rate-limiting step of glycolysis?',
          options: ['Hexokinase', 'Phosphofructokinase-1 (PFK-1)', 'Pyruvate kinase', 'Aldolase'],
          answer: 1,
          explanation:
            'PFK-1 catalyzes the phosphorylation of fructose-6-phosphate to fructose-1,6-bisphosphate and is tightly regulated by ATP/AMP ratios.'
        },
        {
          question:
            'During severe exercise with limited oxygen, what is the crucial purpose of lactate fermentation in muscle tissue?',
          options: [
            'To generate extra ATP directly',
            'To regenerate NAD+ so glycolysis can continue',
            'To buffer muscle pH',
            'To transport pyruvate to the brain'
          ],
          answer: 1,
          explanation:
            'Fermentation reduces pyruvate to lactate solely to oxidize NADH back into NAD+, allowing glycolysis to continue producing ATP.'
        }
      ],
      audioScript: `Welcome to your OnTrack Audio Recap on Cellular Respiration. In this session, we'll break down how your cells turn glucose into usable energy. First, think of respiration as a four-act play. Act one: Glycolysis in the cytoplasm. It costs two ATP to get started, but pays out four ATP and two NADH, leaving you with two molecules of pyruvate. Act two: Pyruvate oxidation in the mitochondrial matrix, stripping off carbon dioxide to create Acetyl-CoA. Act three: The Citric Acid Cycle. Acetyl-CoA enters a continuous metabolic loop, loading up electron carriers with energy. And finally, Act four: The Electron Transport Chain and Chemiosmosis. Electrons cascade down protein complexes, pumping protons into the intermembrane space. When those protons rush back through ATP Synthase, it spins like a turbine, generating the bulk of your thirty-plus ATP molecules. Remember: oxygen is the hero at the end of the line, grabbing electrons and forming water. Without oxygen, the whole chain stalls.`,
      chatHistory: [
        {
          role: 'assistant',
          content:
            'Hi there! I am Sparky, your AI tutor for Cellular Respiration. What would you like to explore today? I can test you on the Krebs cycle, explain chemiosmosis, or quiz you on exam questions!',
          timestamp: new Date(Date.now() - 3600000)
        }
      ],
      stats: { cardsLearned: 5, quizHighScore: 100, testScore: 92, lastStudied: new Date() }
    },
    {
      title: 'Organic Chemistry: Reaction Mechanisms',
      course: 'CHEM 220',
      description:
        'Nucleophilic substitution (SN1 vs SN2) and elimination (E1 vs E2) mechanisms, stereochemistry, and solvent effects.',
      color: 'peach',
      icon: '⚗️',
      type: 'study-set',
      notes: `# Organic Chemistry: Substitution & Elimination

## 1. SN1 vs SN2 Comparison

| Feature | SN1 (Substitution Nucleophilic Unimolecular) | SN2 (Substitution Nucleophilic Bimolecular) |
|---|---|---|
| **Mechanism** | 2 steps (Carbocation intermediate) | 1 concerted step (Backside attack) |
| **Kinetics** | Rate = $k[\\text{Substrate}]$ | Rate = $k[\\text{Substrate}][\\text{Nucleophile}]$ |
| **Substrate Preference** | $3^\\circ > 2^\\circ \\gg 1^\\circ$ (carbocation stability) | $\\text{Methyl} > 1^\\circ > 2^\\circ \\gg 3^\\circ$ (steric hindrance) |
| **Stereochemistry** | Racemization (mix of inversion & retention) | Complete inversion of configuration (Walden inversion) |
| **Nucleophile** | Weak nucleophiles ($H_2O, ROH$) suffice | Requires strong nucleophile ($OH^-, CN^-, I^-$) |
| **Solvent** | Polar protic ($H_2O, EtOH$) stabilizes carbocation | Polar aprotic ($DMSO, DMF, \\text{acetone}$) |

---

## 2. E1 vs E2 Elimination
- **Zaitsev's Rule:** The more substituted, more thermodynamically stable alkene is the major product.
- **Hofmann's Product:** When using a bulky, sterically hindered base (such as Potassium tert-butoxide, $KOtBu$), the less substituted alkene dominates.
- **E2 Stereochemical Requirement:** The leaving group and beta-hydrogen must be **anti-periplanar** (dihedral angle of $180^\\circ$).`,
      cards: [
        {
          prompt: 'What stereochemical outcome occurs during an SN2 reaction?',
          answer: 'Complete inversion of stereochemical configuration (Walden inversion) due to backside attack.',
          mastered: true,
          starred: false,
          repetitionStage: 2
        },
        {
          prompt: 'Why do tertiary alkyl halides NOT undergo SN2 reactions?',
          answer: 'Extreme steric hindrance prevents the nucleophile from attacking the backside of the carbon.',
          mastered: true,
          starred: false,
          repetitionStage: 3
        },
        {
          prompt: 'What is the rate-determining step in an SN1 reaction?',
          answer: 'The spontaneous loss of the leaving group to form a planar carbocation intermediate.',
          mastered: false,
          starred: true,
          repetitionStage: 1
        },
        {
          prompt: 'Which solvent type favors SN2 reactions?',
          answer:
            'Polar aprotic solvents (like DMSO, DMF, Acetone) because they solvate cations without hindering nucleophilic anions.',
          mastered: false,
          starred: false,
          repetitionStage: 1
        },
        {
          prompt: 'State Zaitsev rule for elimination reactions.',
          answer: 'The major alkene product is the more substituted and thermodynamically stable double bond.',
          mastered: true,
          starred: false,
          repetitionStage: 2
        },
        {
          prompt: 'What stereochemical alignment is required for an E2 elimination?',
          answer: 'The leaving group and the beta-hydrogen must be anti-periplanar (180 degrees apart).',
          mastered: false,
          starred: true,
          repetitionStage: 0
        }
      ],
      quiz: [
        {
          question: 'Which substrate reacts fastest in an SN2 displacement reaction with sodium cyanide (NaCN)?',
          options: ['1-Bromobutane', '2-Bromobutane', '2-Bromo-2-methylpropane', 'Bromobenzene'],
          answer: 0,
          explanation:
            '1-Bromobutane is a primary alkyl halide with minimal steric hindrance, ideal for concerted SN2 attack.'
        },
        {
          question:
            'What is the major elimination product when 2-bromo-2-methylbutane reacts with the bulky base potassium tert-butoxide (KOtBu)?',
          options: [
            '2-Methyl-2-butene (Zaitsev product)',
            '2-Methyl-1-butene (Hofmann product)',
            '2-Butanol',
            '1-Butanol'
          ],
          answer: 1,
          explanation:
            'Bulky bases cannot access sterically crowded interior protons, deprotonating the less hindered methyl group to yield the Hofmann product.'
        }
      ],
      practiceTest: [],
      audioScript: `Welcome to your Organic Chemistry recap. Today we untangle the four fundamental aliphatic mechanisms: SN1, SN2, E1, and E2. Start with the substrate: if it's primary, think SN2 or E2; tertiary points toward SN1 or E1. Next, check the nucleophile or base: strong nucleophiles drive bimolecular kinetics, while weak ones wait for unimolecular carbocation formation.`,
      chatHistory: [],
      stats: { cardsLearned: 3, quizHighScore: 90, testScore: 85, lastStudied: new Date() }
    },
    {
      title: 'Cognitive Psychology: Memory Systems',
      course: 'PSYC 101',
      description:
        'Sensory register, working memory architecture, encoding strategies, cognitive biases, and long-term potentiation.',
      color: 'blue',
      icon: '🧠',
      type: 'study-set',
      notes: `# Cognitive Psychology: Memory Architecture

## 1. The Atkinson-Shiffrin Multi-Store Model
1. **Sensory Memory:** High capacity, very brief duration (Iconic memory: ~250ms; Echoic memory: 3–4 seconds).
2. **Working / Short-Term Memory:** Limited capacity ($7 \\pm 2$ items, or ~4 chunks according to modern research), duration 15–30 seconds without rehearsal.
3. **Long-Term Memory:** Unlimited capacity, potentially lifelong duration.

## 2. Baddeley & Hitch Working Memory Model
- **Central Executive:** Allocates attention and coordinates slave systems.
- **Phonological Loop:** Holds verbal and acoustic information (articulatory rehearsal).
- **Visuospatial Sketchpad:** Mental rotation, visual cache, spatial navigation.
- **Episodic Buffer:** Integrates phonological, visual, and spatial information with long-term memory.`,
      cards: [
        {
          prompt: 'What is the capacity of short-term memory according to George Miller?',
          answer: '7 plus or minus 2 chunks of information.',
          mastered: true,
          starred: false,
          repetitionStage: 3
        },
        {
          prompt: 'What component of Baddeley working memory model integrates visual and verbal info?',
          answer: 'The Episodic Buffer.',
          mastered: false,
          starred: false,
          repetitionStage: 1
        },
        {
          prompt: 'What physiological mechanism is considered the cellular basis of long-term learning?',
          answer:
            'Long-Term Potentiation (LTP) — persistent strengthening of synapses based on recent patterns of activity.',
          mastered: true,
          starred: true,
          repetitionStage: 2
        }
      ],
      quiz: [
        {
          question:
            'Which brain structure is primarily responsible for the consolidation of episodic memories from short-term to long-term storage?',
          options: ['Hippocampus', 'Amygdala', 'Cerebellum', 'Occipital lobe'],
          answer: 0,
          explanation:
            'The hippocampus is essential for episodic memory consolidation, famously demonstrated by patient H.M.'
        }
      ],
      practiceTest: [],
      audioScript: `Welcome to your Cognitive Psychology review on Memory Systems. Today we explore how external stimuli enter iconic and echoic sensory stores, pass through the central executive of working memory, and consolidate into long-term semantic and episodic networks.`,
      chatHistory: [],
      stats: { cardsLearned: 2, quizHighScore: 100, testScore: 95, lastStudied: new Date() }
    },
    {
      title: 'Data Structures & Algorithms',
      course: 'CS 106B',
      description: 'Asymptotic complexity, binary search trees, heap priority queues, and dynamic programming.',
      color: 'green',
      icon: '💻',
      type: 'study-set',
      notes: `# Data Structures & Algorithms

## 1. Asymptotic Big-O Complexities

| Data Structure | Access | Search | Insertion | Deletion |
|---|---|---|---|---|
| **Array** | $O(1)$ | $O(n)$ | $O(n)$ | $O(n)$ |
| **Hash Table** | N/A | $O(1)$ avg | $O(1)$ avg | $O(1)$ avg |
| **Balanced BST (AVL/Red-Black)** | $O(\\log n)$ | $O(\\log n)$ | $O(\\log n)$ | $O(\\log n)$ |

## 2. Graph Traversals
- **Breadth-First Search (BFS):** Explores neighbors level by level using a FIFO Queue. Optimal for finding the shortest path in unweighted graphs.
- **Depth-First Search (DFS):** Explores as deep as possible along each branch before backtracking using a LIFO Stack or recursion.`,
      cards: [
        {
          prompt: 'What is the worst-case search time in an unbalanced Binary Search Tree?',
          answer: 'O(n), occurring when elements are inserted in sorted order, forming a linked list.',
          mastered: true,
          starred: false,
          repetitionStage: 2
        },
        {
          prompt: 'Which data structure is used to implement Breadth-First Search (BFS)?',
          answer: 'A Queue (First-In, First-Out).',
          mastered: true,
          starred: false,
          repetitionStage: 3
        },
        {
          prompt: 'What two properties define a dynamic programming problem?',
          answer: 'Optimal substructure and overlapping subproblems.',
          mastered: false,
          starred: true,
          repetitionStage: 1
        }
      ],
      quiz: [
        {
          question: 'What is the worst-case time complexity of QuickSort?',
          options: ['O(n log n)', 'O(n^2)', 'O(n)', 'O(log n)'],
          answer: 1,
          explanation:
            'When the pivot chosen is consistently the smallest or largest element (such as in an already sorted array without random pivoting), QuickSort degrades to O(n^2).'
        }
      ],
      practiceTest: [],
      audioScript: `Welcome to Data Structures and Algorithms with OnTrack. In this session, we contrast trees, graphs, and hash tables, analyzing how Big-O space and time trade-offs dictate optimal architectural choices in real software engineering.`,
      chatHistory: [],
      stats: { cardsLearned: 2, quizHighScore: 95, testScore: 90, lastStudied: new Date() }
    }
  ];
}
