// Test script to demonstrate market creation functionality
// This shows how to create a "Barcelona vs Real Madrid" market

const axios = require('axios');

const BASE_URL = 'http://localhost:3000';

async function testMarketCreation() {
  console.log('🏟️ Testing Market Creation for Barcelona vs Real Madrid\n');
  
  try {
    // Test 1: Create a market with AI assistance
    console.log('1. Creating market with AI assistance...');
    const aiMarketResponse = await axios.post(`${BASE_URL}/api/create-market`, {
      aiAssisted: true,
      endTimeHours: 48 // 48 hours from now
    });
    
    console.log('✅ AI-Generated Market Created:');
    console.log(`   Question: "${aiMarketResponse.data.data.question}"`);
    console.log(`   Market ID: ${aiMarketResponse.data.data.marketId}`);
    console.log(`   End Time: ${aiMarketResponse.data.data.endTime}`);
    console.log(`   Creation Fee: ${aiMarketResponse.data.data.creationFee} ETH`);
    console.log(`   Transaction Hash: ${aiMarketResponse.data.data.transactionHash}\n`);
    
    // Test 2: Create a specific Barcelona vs Real Madrid market
    console.log('2. Creating specific Barcelona vs Real Madrid market...');
    const specificMarketResponse = await axios.post(`${BASE_URL}/api/create-market`, {
      question: "Will Barcelona beat Real Madrid in their next El Clasico match?",
      endTimeHours: 72 // 72 hours from now
    });
    
    console.log('✅ Barcelona vs Real Madrid Market Created:');
    console.log(`   Question: "${specificMarketResponse.data.data.question}"`);
    console.log(`   Market ID: ${specificMarketResponse.data.data.marketId}`);
    console.log(`   End Time: ${specificMarketResponse.data.data.endTime}`);
    console.log(`   Creation Fee: ${specificMarketResponse.data.data.creationFee} ETH`);
    console.log(`   Transaction Hash: ${specificMarketResponse.data.data.transactionHash}\n`);
    
    const marketId = specificMarketResponse.data.data.marketId;
    
    // Test 3: Place a bet on the market
    console.log('3. Placing a bet on Barcelona to win...');
    const betResponse = await axios.post(`${BASE_URL}/api/bet`, {
      marketId: marketId,
      betYes: true, // Betting YES (Barcelona wins)
      amount: 0.1 // 0.1 ETH
    });
    
    console.log('✅ Bet Placed:');
    console.log(`   Market ID: ${betResponse.data.data.marketId}`);
    console.log(`   Bet: ${betResponse.data.data.betYes ? 'YES' : 'NO'} (Barcelona wins)`);
    console.log(`   Amount: ${betResponse.data.data.amount} ETH`);
    console.log(`   Transaction Hash: ${betResponse.data.data.transactionHash}\n`);
    
    // Test 4: Get updated market information
    console.log('4. Fetching updated market information...');
    const marketsResponse = await axios.get(`${BASE_URL}/api/markets`);
    const ourMarket = marketsResponse.data.data.find(m => m.id === marketId);
    
    console.log('✅ Updated Market Info:');
    console.log(`   Question: "${ourMarket.question}"`);
    console.log(`   YES Pool: ${ourMarket.yesPool} ETH`);
    console.log(`   NO Pool: ${ourMarket.noPool} ETH`);
    console.log(`   Status: ${ourMarket.status === 0 ? 'Active' : ourMarket.status === 1 ? 'Closed' : 'Resolved'}`);
    console.log(`   Time Remaining: ${((new Date(ourMarket.endTime) - new Date()) / (1000 * 60 * 60)).toFixed(1)} hours\n`);
    
    // Test 5: AI Analysis of the new market
    console.log('5. Getting AI analysis of the new market...');
    const analysisResponse = await axios.get(`${BASE_URL}/api/market/${marketId}/ai-analysis`);
    
    console.log('✅ AI Analysis:');
    console.log(`   Analysis: ${analysisResponse.data.data.analysis}\n`);
    
    console.log('🎉 All tests completed successfully!');
    console.log('\n📋 Summary:');
    console.log(`   - Created AI-assisted market: Market ID ${aiMarketResponse.data.data.marketId}`);
    console.log(`   - Created Barcelona vs Real Madrid market: Market ID ${marketId}`);
    console.log(`   - Placed 0.1 ETH bet on Barcelona to win`);
    console.log(`   - Market is now active and ready for trading`);
    
  } catch (error) {
    console.error('❌ Error during testing:', error.response?.data || error.message);
  }
}

// Additional test functions for other blockchain operations
async function testBettingOperations() {
  console.log('\n🎯 Testing Additional Betting Operations\n');
  
  try {
    // Get all markets first
    const marketsResponse = await axios.get(`${BASE_URL}/api/markets`);
    const markets = marketsResponse.data.data;
    
    if (markets.length === 0) {
      console.log('No markets available for testing betting operations');
      return;
    }
    
    const marketId = markets[0].id;
    console.log(`Using Market ID ${marketId} for testing: "${markets[0].question}"`);
    
    // Test placing multiple bets
    console.log('\n1. Placing multiple bets...');
    
    // Bet YES
    const betYesResponse = await axios.post(`${BASE_URL}/api/bet`, {
      marketId: marketId,
      betYes: true,
      amount: 0.05
    });
    console.log(`✅ Bet YES placed: ${betYesResponse.data.data.transactionHash}`);
    
    // Bet NO
    const betNoResponse = await axios.post(`${BASE_URL}/api/bet`, {
      marketId: marketId,
      betYes: false,
      amount: 0.03
    });
    console.log(`✅ Bet NO placed: ${betNoResponse.data.data.transactionHash}`);
    
    // Get updated market info
    const updatedMarketsResponse = await axios.get(`${BASE_URL}/api/markets`);
    const updatedMarket = updatedMarketsResponse.data.data.find(m => m.id === marketId);
    
    console.log('\n📊 Updated Market Pools:');
    console.log(`   YES Pool: ${updatedMarket.yesPool} ETH`);
    console.log(`   NO Pool: ${updatedMarket.noPool} ETH`);
    console.log(`   Total Pool: ${(parseFloat(updatedMarket.yesPool) + parseFloat(updatedMarket.noPool)).toFixed(4)} ETH`);
    
  } catch (error) {
    console.error('❌ Error during betting operations:', error.response?.data || error.message);
  }
}

// Run the tests
if (require.main === module) {
  testMarketCreation()
    .then(() => testBettingOperations())
    .catch(console.error);
}

module.exports = { testMarketCreation, testBettingOperations };
