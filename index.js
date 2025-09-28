  import { ethers } from "ethers";
  import express from "express";
  import { ChatOpenAI } from "@langchain/openai";
  import { PromptTemplate } from "@langchain/core/prompts";
  import cors from "cors";
  import dotenv from "dotenv";
  dotenv.config();

  const PRIVATE_KEY = "0x686bab5a1347fa6cc0167c083e41fac0cf31f62c46a7792877195cf724cc5253";
  const RPC_URL = "https://eth-sepolia.g.alchemy.com/v2/JIPTKH1MaYX-pqia-6yOz";
  const contractAddress = "0x241a40c355641Fec8e8b11E5197c9a3C90896132";

  // Contract ABI
  import abi from "./abi.json" with { type: "json" }; 


  const app = express();
  app.use(cors());
  app.use(express.json());

  // Initialize LangChain
  const llm = new ChatOpenAI({
    openAIApiKey: process.env.OPENAI_API_KEY || "your-openai-api-key-here",
    modelName: "gpt-4.1", 
    temperature: 0.7,
  });

  // Initialize contract
  let contract;

  
    const provider = new ethers.JsonRpcProvider(RPC_URL);
    const wallet = new ethers.Wallet(PRIVATE_KEY, provider);
    contract = new ethers.Contract(contractAddress, abi, wallet);
    console.log("Contract initialized");
  

  // Fetch all markets
  async function fetchMarkets() {
    const nextMarketId = await contract.nextMarketId();
    console.log(nextMarketId)
    const markets = [];
    
    for (let i = 0; i < nextMarketId; i++) {
      const market = await contract.markets(i);
      console.log("market---->",market.status)
      markets.push({
        id: i,
        question: market.question,
        yesPool: ethers.formatEther(market.yesPool),
        noPool: ethers.formatEther(market.noPool),
        startTime: new Date(Number(market.createdAt) * 1000),
        endTime: new Date(Number(market.endTime) * 1000),
        status: market.status,
        creator: market.creator
      });
    }
    return markets;
  }

  // AI Analysis with LangChain
  async function analyzeMarketWithAI(market) {
    const prompt = PromptTemplate.fromTemplate(`
  You are an expert prediction market analyst. Analyze this market and provide insights:

  Current time: {currentTime}
  Market Question: {question}
  YES Pool: {yesPool} ETH
  NO Pool: {noPool} ETH
  End Time: {endTime}
  Market ID: {id}

  Provide:
  1. Risk Assessment (High/Medium/Low)
  2. Market Sentiment (Bullish/Bearish/Neutral)
  3. Trading Recommendation (YES/NO/HOLD)
  4. Key Insights (2-3 sentences)
  5. Confidence Level (1-10)
  6. Time Analysis (how much time is left, urgency level)

  Format as JSON with these exact keys: risk, sentiment, recommendation, insights, confidence, timeAnalysis
  `);

    const formattedPrompt = await prompt.format({
      question: market.question,
      yesPool: market.yesPool,
      noPool: market.noPool,
      endTime: market.endTime.toISOString(),
      id: market.id,
      currentTime: new Date().toISOString()
    });

    const response = await llm.invoke(formattedPrompt);
    return response.content;
  }

  // Overall market analysis
  async function getOverallAnalysis(markets) {
    const marketSummary = markets.map(m => 
      `Market ${m.id}: "${m.question}" - YES: ${m.yesPool} ETH, NO: ${m.noPool} ETH`
    ).join('\n');

    const prompt = PromptTemplate.fromTemplate(`
  Analyze these prediction markets and provide overall insights:

  {marketSummary}

  Provide:
  1. Overall Market Sentiment (Bullish/Bearish/Mixed)
  2. Most Active Category
  3. Top 3 Trading Opportunities
  4. Risk Assessment
  5. General Recommendations

  Format as JSON with keys: sentiment, activeCategory, opportunities, riskAssessment, recommendations
  `);

    const formattedPrompt = await prompt.format({ marketSummary });
    const response = await llm.invoke(formattedPrompt);
    return response.content;
  }

  // API Routes
  app.get('/api/markets', async (req, res) => {
    try {
      const markets = await fetchMarkets();
      res.json({ success: true, data: markets });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.get('/api/market/:id/ai-analysis', async (req, res) => {
    try {
      const markets = await fetchMarkets();
      const market = markets.find(m => m.id === parseInt(req.params.id));
      
      if (!market) {
        return res.status(404).json({ success: false, error: 'Market not found' });
      }
      
      const analysis = await analyzeMarketWithAI(market);
      res.json({ success: true, data: { market, analysis } });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.get('/api/overall-analysis', async (req, res) => {
    try {
      const markets = await fetchMarkets();
      const analysis = await getOverallAnalysis(markets);
      res.json({ success: true, data: { markets, analysis } });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.get('/api/ai-recommendations', async (req, res) => {
    try {
      const markets = await fetchMarkets();
      const recommendations = [];
      
      for (const market of markets) {
        const analysis = await analyzeMarketWithAI(market);
        recommendations.push({
          marketId: market.id,
          question: market.question,
          aiAnalysis: analysis
        });
      }
      
      res.json({ success: true, data: recommendations });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Get stake amounts for specific market and wallet
  app.get('/api/market/:marketId/stake/:walletAddress', async (req, res) => {
    try {
      const { marketId, walletAddress } = req.params;
      
      // Validate inputs
      if (!marketId || !walletAddress) {
        return res.status(400).json({ 
          success: false, 
          error: 'Market ID and wallet address are required' 
        });
      }

      // Get YES stake
      const yesStake = await contract.yesStake(marketId, walletAddress);
      
      // Get NO stake
      const noStake = await contract.noStake(marketId, walletAddress);
      
      // Get market info for context
      const markets = await fetchMarkets();
      const market = markets.find(m => m.id === parseInt(marketId));
      
      res.json({
        success: true,
        data: {
          marketId: parseInt(marketId),
          walletAddress: walletAddress,
          yesStake: ethers.formatEther(yesStake),
          noStake: ethers.formatEther(noStake),
          totalStake: ethers.formatEther(yesStake + noStake),
          marketInfo: market || null
        }
      });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Get all stakes for a specific market
  app.get('/api/market/:marketId/stakes', async (req, res) => {
    try {
      const { marketId } = req.params;
      
      if (!marketId) {
        return res.status(400).json({ 
          success: false, 
          error: 'Market ID is required' 
        });
      }

      // Get market info
      const markets = await fetchMarkets();
      const market = markets.find(m => m.id === parseInt(marketId));
      
      if (!market) {
        return res.status(404).json({ 
          success: false, 
          error: 'Market not found' 
        });
      }

      // Note: This endpoint shows the total pools, not individual stakes
      // Individual stakes require knowing the wallet addresses
      res.json({
        success: true,
        data: {
          marketId: parseInt(marketId),
          marketQuestion: market.question,
          totalYesPool: market.yesPool,
          totalNoPool: market.noPool,
          totalPool: (parseFloat(market.yesPool) + parseFloat(market.noPool)).toString(),
          note: "To get individual stakes, use /api/market/:marketId/stake/:walletAddress"
        }
      });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Get stakes for a wallet across ALL markets
  app.get("/api/wallet/:walletAddress/stakes", async (req, res) => {
      try {
        const { walletAddress } = req.params;
    
        if (!walletAddress) {
          return res.status(400).json({
            success: false,
            error: "Wallet address is required"
          });
        }
    
        const markets = await fetchMarkets();
        const walletStakes = [];
    
        let totalYesStake = 0;
        let totalNoStake = 0;
        console.log("done")
        for (const market of markets) {
          try {
            // BigNumber values from contract
            const yesStakeBN = await contract.yesStake(market.id, walletAddress);
            const noStakeBN = await contract.noStake(market.id, walletAddress);
    
            // Convert to ETH (float)
            const yesStakeEth = parseFloat(ethers.formatEther(yesStakeBN));
            const noStakeEth = parseFloat(ethers.formatEther(noStakeBN));
              console.log(yesStakeEth, noStakeEth)
            totalYesStake += yesStakeEth;
            totalNoStake += noStakeEth;
    
            walletStakes.push({
              marketId: Number(market.id),
              marketQuestion: market.question,
              yesStake: yesStakeEth,
              noStake: noStakeEth,
              totalStake: yesStakeEth + noStakeEth, // ✅ safe float for JSON
              marketStatus: Number(market.status),
              marketEndTime: market.endTime.toISOString()
            });
          } catch (error) {
            console.error(`Error fetching stakes for market ${market.id}:`, error);
          }
        }
        console.log("koooooooo")
        console.log(walletStakes)
        res.json({
          success: true,
          data: {
            walletAddress,
            totalMarkets: markets.length,
            marketsWithStakes: walletStakes.length,
            totalYesStake,
            totalNoStake,
            totalStake: totalYesStake + totalNoStake,
            stakes: walletStakes
          }
        });
      } catch (error) {
        console.error("API error:", error);
        res.status(500).json({ success: false, error: error.message });
      }
    });

  // AI Agent for personalized wallet analysis
  app.post('/api/ai-agent/wallet-analysis', async (req, res) => {
    try {
      const { walletAddress, question } = req.body;
      
      if (!walletAddress || !question) {
        return res.status(400).json({ 
          success: false, 
          error: 'Wallet address and question are required' 
        });
      }

      // Fetch all market details
      const markets = await fetchMarkets();
      
      // Get wallet stakes for all markets
      const walletStakes = [];
      let totalYesStake = 0;
      let totalNoStake = 0;

      for (const market of markets) {
        try {
          const yesStakeBN = await contract.yesStake(market.id, walletAddress);
          const noStakeBN = await contract.noStake(market.id, walletAddress);
          
          const yesStakeEth = parseFloat(ethers.formatEther(yesStakeBN));
          const noStakeEth = parseFloat(ethers.formatEther(noStakeBN));
          
          totalYesStake += yesStakeEth;
          totalNoStake += noStakeEth;

          const timeLeft = (market.endTime - new Date()) / (1000 * 60 * 60); // hours
          
          walletStakes.push({
            marketId: market.id,
            marketQuestion: market.question,
            yesPool: market.yesPool,
            noPool: market.noPool,
            totalPool: (parseFloat(market.yesPool) + parseFloat(market.noPool)).toFixed(4),
            userYesStake: yesStakeEth,
            userNoStake: noStakeEth,
            userTotalStake: yesStakeEth + noStakeEth,
            marketStatus: market.status === 0 ? 'Active' : market.status === 1 ? 'Closed' : 'Resolved',
            timeRemaining: timeLeft > 0 ? `${timeLeft.toFixed(1)} hours` : 'Expired',
            endTime: market.endTime.toISOString()
          });
        } catch (error) {
          console.error(`Error fetching stakes for market ${market.id}:`, error);
        }
      }

      // Create personalized analysis prompt
      const walletSummary = walletStakes.map(ws => 
          `Market ID: ${ws.marketId}  
          Question: "${ws.marketQuestion}"  
          - Market YES Pool: ${ws.yesPool} ETH | Market NO Pool: ${ws.noPool} ETH  
          - Your YES Stake: ${ws.userYesStake} ETH | Your NO Stake: ${ws.userNoStake} ETH  
          - Your Total Stake: ${ws.userTotalStake} ETH  
          - Status: ${ws.marketStatus} | Time Remaining: ${ws.timeRemaining}`
        ).join('\n\n');
        
        const prompt = PromptTemplate.fromTemplate(`
        You are an AI prediction market advisor. A user with wallet address {walletAddress} has asked: "{userQuestion}".
        
        Current time: {currentTime}
        
        User's Portfolio Overview:
        - Total YES Stakes: {totalYesStake} ETH
        - Total NO Stakes: {totalNoStake} ETH
        - Total Portfolio Value: {totalPortfolio} ETH
        - Markets Participated: {marketsCount}
        
        Relevant Market(s) (filtered from portfolio based on the user’s question):
        {walletSummary}
        
        Task:
        1. Write a personalized response (20–30 words) to the user's question using only the relevant market(s).  
        2. Provide a concise portfolio analysis.  
        3. For each relevant market, include the market question along with its YES and NO pool values.  
        
        
        `);
      const formattedPrompt = await prompt.format({
        walletAddress: walletAddress,
        userQuestion: question,
        currentTime: new Date().toISOString(),
        totalYesStake: totalYesStake.toFixed(4),
        totalNoStake: totalNoStake.toFixed(4),
        totalPortfolio: (totalYesStake + totalNoStake).toFixed(4),
        marketsCount: walletStakes.length,
        walletSummary: walletSummary
      });

      const response = await llm.invoke(formattedPrompt);
      
      res.json({ 
        success: true, 
        data: {
          walletAddress: walletAddress,
          question: question,
          
          aiAnalysis: response.content,
          timestamp: new Date().toISOString()
        }
      });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // User can ask questions about markets
  app.post('/api/ask-question', async (req, res) => {
    try {
      const { question } = req.body;
      
      if (!question) {
        return res.status(400).json({ success: false, error: 'Question is required' });
      }

      const markets = await fetchMarkets();
      const marketSummary = markets.map(m => 
        `Market ${m.id}: "${m.question}" - YES Pool: ${m.yesPool} ETH, NO Pool: ${m.noPool} ETH, Status: ${m.status}, Start Time: ${m.startTime.toISOString()}, End Time: ${m.endTime.toISOString()}`
      ).join('\n');

      const prompt = PromptTemplate.fromTemplate(`
  You are an expert prediction market analyst. A user has asked: "{userQuestion}"

  Current time: {currentTime}

  Here are the current markets:
  {marketSummary}

  Please provide a helpful answer based on the market data. If the question is about specific markets, reference them by ID.
  If the question is about trading strategies, provide actionable advice.
  If the question is about market trends, analyze the data and give insights.
  Consider the time remaining until market closure when giving advice.

  Format your response as JSON with these keys:
  - answer: Your main response (2-3 paragraphs)
  - relevantMarkets: Array of market IDs that are relevant to the question
  - suggestions: Array of actionable suggestions
  - confidence: Your confidence level (1-10)
  `);

      const formattedPrompt = await prompt.format({
        userQuestion: question,
        marketSummary: marketSummary,
        currentTime: new Date().toISOString()
      });

      const response = await llm.invoke(formattedPrompt);
      
      res.json({ 
        success: true, 
        data: {
          question: question,
          answer: response.content,
          timestamp: new Date().toISOString()
        }
      });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // General AI Agent for market statistics and wallet queries
  app.post('/api/ai-agent/general', async (req, res) => {
    try {
      const { question, walletAddress } = req.body;
      
      if (!question) {
        return res.status(400).json({ success: false, error: 'Question is required' });
      }
      const classify_prompt = PromptTemplate.fromTemplate(`
        You are a classifier for a prediction market assistant.
        
        
        User question: "{userQuestion}"
        
       
        
        Classification Rules:
        - If the user question is about **creating a market** or **placing a bet (yes/no)** → output {{ "classify": 1 }}
        - If the user question is about **reading, checking, or analyzing information** (stakes, pools, portfolio, analysis, stats) → output {{ "classify": 0 }}
        
        Answer strictly in JSON, no extra text.
        `);
        const classif_template = await classify_prompt.format({
          userQuestion: question,
          
        });
        const classify_response = await llm.invoke(classif_template);
        const classify = JSON.parse(classify_response.content);
        console.log("classify---->",classify)
        if(classify.classify == 1){
          const write_prompts = PromptTemplate.fromTemplate(`
            You are a classifier and extractor for a prediction market platform.
            
            
            
            Task:
            1. If the user question is about **creating a market**, classify it with:
               {{
                 "classify_id": 0,
                 "question": "<extracted market question>",
                 
               }}
            
               - Extract the actual market question by removing phrases like "create a market", "make a market", etc.
            2: If the user question is about **placing a bet (yes/no)**, classify it with:
               {{
                 "classify_id": 1,
                 
                
               }}
               - Extract the actual market question by removing phrases like "place a bet", "make a bet", etc.
              
            
            
            
            User question: "{userQuestion}"
              
            Answer strictly in JSON, no explanations, no extra text.
            `);
            const write_template = await write_prompts.format({
              userQuestion: question,
              
            });
            const write_response = await llm.invoke(write_template);
            const write = JSON.parse(write_response.content);
            const endTime = new Date(Date.now() + 6 * 60 * 1000);
            console.log("write-response---->",write)
            if (write['classify_id'] == 0){
// Convert to IST (UTC + 5h30m)
            const endTimeIST = new Date(endTime.getTime() + (5 * 60 + 30) * 60 * 1000);

            // Convert to BIGINT (epoch in ms)
            
            // write['endTime'] = endTimeBigInt;
            console.log("write---->",write)
            let result = {
              classify_id: 0,
              question: write.question,
              endTime: endTimeIST.toISOString()
            };
            return res.json({ success: true, data: { write: result } });
          }
          else if (write['classify_id'] == 1){
            const markets = await fetchMarkets();
            const marketDetails = markets.map(m => {
              const yesPool = parseFloat(m.yesPool);
              const noPool = parseFloat(m.noPool);
              const timeLeft = (m.endTime - new Date()) / (1000 * 60 * 60);
              
              
              
              return `Market ${m.id}: "${m.question}"
        - YES Pool: ${m.yesPool} ETH | NO Pool: ${m.noPool} ETH
        - Status: ${m.status === 0 ? 'Active' : m.status === 1 ? 'Closed' : 'Resolved'}
        - Time Remaining: ${timeLeft > 0 ? `${timeLeft.toFixed(1)} hours` : 'Expired'}`;
            }).join('\n\n');
            const prompt = PromptTemplate.fromTemplate(`
              You are a market intent extractor for a prediction market platform.
              
              
              User question: "{userQuestion}"
              
              All Markets:
              {marketDetails}
              
              Task:
              1. If the user question is about **staking / betting**:
                 - Identify the market whose "question" best matches the user query.
                 - Extract the stake amount (in ETH).
                 - Determine if it's a YES or NO bet:
                   - Default to "is_yes": true unless the user explicitly says "NO".
                 - Return JSON in this format:
                   {{ "market_id": <id>, "is_yes": true/false, "amount": <number> }}
              
              
                   
              Answer strictly in JSON. No explanations.
              `);
              console.log("question---->",question)
              const formattedPrompt = await prompt.format({
                userQuestion: question,
                marketDetails: marketDetails
                
              });
              const response = await llm.invoke(formattedPrompt);
              const market_id = JSON.parse(response.content);
              console.log("market_id---->",market_id)
              function getMarketStatus(marketId, markets) {
                const market = markets.find(m => String(m.id) === String(marketId));
                if (!market) {
                  return null; // not found
                }
              
                switch (Number(market.status)) {
                  case 0:
                    return true;
                  case 1:
                    return false;
                  default:
                    return false;
                }
              }
              
              // Example usage:
              const status = getMarketStatus(market_id.market_id, markets);
            let result = {
              classify_id: 1,
              is_yes: market_id.is_yes,
              amount: market_id.amount,
              market_id: market_id.market_id,
              status: status
              // endTime: write.endTime
            };
            return res.json({ success: true, data: { write: result } });
          }
          
        }
      else{

       
      
      const markets = await fetchMarkets();
      
      // Calculate market statistics
      let totalYesPool = 0;
      let totalNoPool = 0;
      let activeMarkets = 0;
      let closedMarkets = 0;
      let marketsClosingSoon = 0;
      
      const marketDetails = markets.map(m => {
        const yesPool = parseFloat(m.yesPool);
        const noPool = parseFloat(m.noPool);
        const timeLeft = (m.endTime - new Date()) / (1000 * 60 * 60);
        
        totalYesPool += yesPool;
        totalNoPool += noPool;
        console.log(m.status)
        if (Number(m.status) == 0) activeMarkets++;
        if (Number(m.status) == 1) closedMarkets++;
        if (timeLeft < 24 && timeLeft > 0) marketsClosingSoon++;
        
        return `Market ${m.id}: "${m.question}"
  - YES Pool: ${m.yesPool} ETH | NO Pool: ${m.noPool} ETH
  - Status: ${m.status === 0 ? 'Active' : m.status === 1 ? 'Closed' : 'Resolved'}
  - Time Remaining: ${timeLeft > 0 ? `${timeLeft.toFixed(1)} hours` : 'Expired'}`;
      }).join('\n\n');

      // Get wallet-specific data if wallet address provided
      let walletData = '';
      if (walletAddress) {
        let walletTotalYes = 0;
        let walletTotalNo = 0;
        let walletMarkets = 0;
        
        for (const market of markets) {
          try {
            const yesStakeBN = await contract.yesStake(market.id, walletAddress);
            const noStakeBN = await contract.noStake(market.id, walletAddress);
            
            const yesStakeEth = parseFloat(ethers.formatEther(yesStakeBN));
            const noStakeEth = parseFloat(ethers.formatEther(noStakeBN));
            
            if (yesStakeEth > 0 || noStakeEth > 0) {
              walletTotalYes += yesStakeEth;
              walletTotalNo += noStakeEth;
              walletMarkets++;
            }
          } catch (error) {
            console.error(`Error fetching stakes for market ${market.id}:`, error);
          }
        }
        
        walletData = `
  Wallet Analysis for ${walletAddress}:
  - Total YES Stakes: ${walletTotalYes.toFixed(4)} ETH
  - Total NO Stakes: ${walletTotalNo.toFixed(4)} ETH
  - Total Portfolio: ${(walletTotalYes + walletTotalNo).toFixed(4)} ETH
  - Markets Participated: ${walletMarkets}`;
      }

      const prompt = PromptTemplate.fromTemplate(`
  You are a comprehensive AI assistant for a prediction market platform.

  Current time: {currentTime}
  User question: "{userQuestion}"

  Market Statistics:
  - Total Markets: {totalMarkets}
  - Active Markets: {activeMarkets}
  - Closed Markets: {closedMarkets}
  - Markets Closing Soon (<24h): {marketsClosingSoon}
  - Total YES Pool: {totalYesPool} ETH
  - Total NO Pool: {totalNoPool} ETH
  - Total Platform Volume: {totalVolume} ETH

  {walletData}

  All Markets:
  {marketDetails}

  Based on the user's question, provide a helpful response. If they ask about:
  - Market statistics: Provide the numbers above
  - Live markets: List active markets with details
  - Wallet stakes: Use wallet data if provided
  - Trading opportunities: Analyze market pools and timing
  - Platform overview: Give comprehensive statistics

  Keep responses informative and concise. Include specific numbers and market details when relevant.
  `);

      const formattedPrompt = await prompt.format({
        userQuestion: question,
        currentTime: new Date().toISOString(),
        totalMarkets: markets.length,
        activeMarkets: activeMarkets,
        closedMarkets: closedMarkets,
        marketsClosingSoon: marketsClosingSoon,
        totalYesPool: totalYesPool.toFixed(4),
        totalNoPool: totalNoPool.toFixed(4),
        totalVolume: (totalYesPool + totalNoPool).toFixed(4),
        walletData: walletData,
        marketDetails: marketDetails
      });

      const response = await llm.invoke(formattedPrompt);
      
      res.json({ 
        success: true, 
        data: {
          question: question,
          walletAddress: walletAddress || null,
          marketStats: {
            totalMarkets: markets.length,
            activeMarkets: activeMarkets,
            closedMarkets: closedMarkets,
            marketsClosingSoon: marketsClosingSoon,
            totalYesPool: totalYesPool.toFixed(4),
            totalNoPool: totalNoPool.toFixed(4),
            totalVolume: (totalYesPool + totalNoPool).toFixed(4)
          },
          aiResponse: response.content,
          timestamp: new Date().toISOString()
        }
        
      });
    }
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Simple chat endpoint for quick questions
  app.post('/api/chat', async (req, res) => {
    try {
      const { message } = req.body;
      
      if (!message) {
        return res.status(400).json({ success: false, error: 'Message is required' });
      }

      const markets = await fetchMarkets();
      const marketData = markets.length > 0 ? 
        markets.map(m => 
          `Market ${m.id}: "${m.question}" - YES Pool: ${m.yesPool} ETH, NO Pool: ${m.noPool} ETH, Status: ${m.status}, Start Time: ${m.startTime.toISOString()}, End Time: ${m.endTime.toISOString()}`
        ).join('\n') : 
        'No markets currently available';

      const prompt = PromptTemplate.fromTemplate(`
  You are a helpful AI assistant for a prediction market platform. 

  Current time: {currentTime}
  User message: "{userMessage}"
  Market context: {marketContext}

  Provide a helpful response. If the user is asking about markets, trading, or predictions, give relevant advice and show yes pool no pool for each market also.
  Consider the time remaining until market closure when giving advice.
  Keep responses concise and helpful.

  Respond in a conversational tone.
  `);

      const formattedPrompt = await prompt.format({
        userMessage: message,
        marketContext: marketData,
        currentTime: new Date().toISOString()
      });

      const response = await llm.invoke(formattedPrompt);
      
      res.json({ 
        success: true, 
        data: {
          message: message,
          response: response.content,
          timestamp: new Date().toISOString()
        }
      });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Start server
  const PORT =3000;



    
    app.listen(PORT, () => {
      console.log(`🤖 AI Market Agent with LangChain running on port ${PORT}`);
      console.log(`📊 Available endpoints:`);
      console.log(`   GET /api/markets - Get all markets`);
      console.log(`   GET /api/market/:id/ai-analysis - Get AI analysis for specific market`);
      console.log(`   GET /api/overall-analysis - Get overall market analysis`);
      console.log(`   GET /api/ai-recommendations - Get AI recommendations for all markets`);
      console.log(`   GET /api/market/:marketId/stake/:walletAddress - Get stake amounts for specific market and wallet`);
      console.log(`   GET /api/market/:marketId/stakes - Get total stakes for a market`);
      console.log(`   GET /api/wallet/:walletAddress/stakes - Get stakes for wallet across ALL markets`);
      console.log(`   POST /api/ai-agent/wallet-analysis - Personalized AI analysis for specific wallet`);
      console.log(`   POST /api/ai-agent/general - General AI agent for market stats and wallet queries`);
      console.log(`   POST /api/ask-question - Ask detailed questions about markets`);
      console.log(`   POST /api/chat - Simple chat with AI about markets`);
    });


