# AI-Powered Prediction Market Platform

A comprehensive prediction market platform with AI assistance for market creation, analysis, and trading operations.

## Features

### 🔍 Read Operations (Blockchain Queries)
- **Market Discovery**: Get all active markets with real-time data
- **AI Analysis**: Get AI-powered insights for individual markets
- **Portfolio Tracking**: Track wallet stakes across all markets
- **Market Statistics**: Comprehensive platform analytics

### 🔗 Write Operations (Blockchain Transactions)
- **Market Creation**: Create new prediction markets with AI assistance
- **Trading**: Place bets on YES/NO outcomes
- **Market Management**: Close markets and propose outcomes
- **Rewards**: Claim winnings from resolved markets

## API Endpoints

### Read Operations

#### Get All Markets
```http
GET /api/markets
```
Returns all available prediction markets with current pool sizes and status.

#### Get Market Analysis
```http
GET /api/market/:id/ai-analysis
```
Get AI-powered analysis for a specific market including risk assessment and trading recommendations.

#### Get Wallet Stakes
```http
GET /api/wallet/:walletAddress/stakes
```
Get all stakes for a specific wallet across all markets.

#### AI Chat & Analysis
```http
POST /api/ai-agent/general
Content-Type: application/json

{
  "question": "What are the best trading opportunities?",
  "walletAddress": "0x..." // optional
}
```

### Write Operations

#### Create Market
```http
POST /api/create-market
Content-Type: application/json

{
  "question": "Will Barcelona beat Real Madrid in their next match?",
  "endTimeHours": 48,
  "aiAssisted": false
}
```

**AI-Assisted Market Creation:**
```http
POST /api/create-market
Content-Type: application/json

{
  "aiAssisted": true,
  "endTimeHours": 72
}
```

#### Place Bet
```http
POST /api/bet
Content-Type: application/json

{
  "marketId": 1,
  "betYes": true,
  "amount": 0.1
}
```

#### Close Market
```http
POST /api/close-market
Content-Type: application/json

{
  "marketId": 1
}
```

#### Propose AI Outcome
```http
POST /api/propose-ai-outcome
Content-Type: application/json

{
  "marketId": 1,
  "isYes": true,
  "eventUri": "https://example.com/match-result"
}
```

#### Stake Support/Oppose
```http
POST /api/stake-support
Content-Type: application/json

{
  "marketId": 1,
  "amount": 0.05
}
```

```http
POST /api/stake-oppose
Content-Type: application/json

{
  "marketId": 1,
  "amount": 0.05
}
```

#### Claim Rewards
```http
POST /api/claim-rewards
Content-Type: application/json

{
  "marketId": 1
}
```

## Example Usage

### Creating a Barcelona vs Real Madrid Market

```javascript
const axios = require('axios');

// Create a specific market
const createMarket = async () => {
  const response = await axios.post('http://localhost:3000/api/create-market', {
    question: "Will Barcelona beat Real Madrid in their next El Clasico match?",
    endTimeHours: 72
  });
  
  console.log('Market Created:', response.data.data);
  return response.data.data.marketId;
};

// Place a bet
const placeBet = async (marketId) => {
  const response = await axios.post('http://localhost:3000/api/bet', {
    marketId: marketId,
    betYes: true, // Betting Barcelona wins
    amount: 0.1   // 0.1 ETH
  });
  
  console.log('Bet Placed:', response.data.data);
};

// Get AI analysis
const getAnalysis = async (marketId) => {
  const response = await axios.get(`http://localhost:3000/api/market/${marketId}/ai-analysis`);
  console.log('AI Analysis:', response.data.data.analysis);
};
```

### AI-Assisted Market Creation

```javascript
// Let AI generate an interesting market question
const createAIMarket = async () => {
  const response = await axios.post('http://localhost:3000/api/create-market', {
    aiAssisted: true,
    endTimeHours: 48
  });
  
  console.log('AI-Generated Market:', response.data.data.question);
};
```

## Market Lifecycle

1. **Creation**: Market creator pays fee and sets question + end time
2. **Trading**: Users place bets on YES/NO outcomes
3. **Closing**: Market closes at specified time
4. **Resolution**: AI proposes outcome, community stakes support/oppose
5. **Settlement**: Winners claim rewards

## AI Features

### Market Creation
- **Smart Question Generation**: AI creates engaging, binary prediction questions
- **Category Diversity**: Sports, politics, technology, current events
- **Verifiable Outcomes**: Questions based on resolvable facts

### Market Analysis
- **Risk Assessment**: High/Medium/Low risk classification
- **Sentiment Analysis**: Bullish/Bearish/Neutral market sentiment
- **Trading Recommendations**: YES/NO/HOLD suggestions
- **Time Analysis**: Urgency and timing insights

### Portfolio Management
- **Personalized Analysis**: Wallet-specific insights and recommendations
- **Performance Tracking**: Track wins, losses, and portfolio value
- **Opportunity Identification**: Find best trading opportunities

## Technical Details

### Blockchain Integration
- **Network**: Ethereum Sepolia Testnet
- **Contract**: Custom prediction market smart contract
- **Wallet**: Automated wallet management for transactions
- **Gas Optimization**: Efficient transaction handling

### AI Integration
- **Model**: OpenAI GPT-4
- **Framework**: LangChain for prompt management
- **Context**: Real-time market data integration
- **Personalization**: Wallet-specific analysis

## Getting Started

1. **Install Dependencies**
```bash
npm install
```

2. **Set Environment Variables**
```bash
# Create .env file
OPENAI_API_KEY=your_openai_api_key_here
```

3. **Start Server**
```bash
npm start
```

4. **Test Functionality**
```bash
node test_market_creation.js
```

## Error Handling

All endpoints return consistent error responses:
```json
{
  "success": false,
  "error": "Error message",
  "details": "Additional error details"
}
```

## Transaction Monitoring

All blockchain transactions include:
- Transaction hash for tracking
- Block number for confirmation
- Gas usage information
- Timestamp for audit trail

## Security Considerations

- Private key management for automated transactions
- Input validation for all parameters
- Rate limiting for API endpoints
- Error handling for blockchain failures

## Future Enhancements

- [ ] Multi-signature wallet support
- [ ] Advanced AI market analysis
- [ ] Real-time notifications
- [ ] Mobile app integration
- [ ] Cross-chain support
- [ ] Advanced trading strategies
- [ ] Community governance features
