const axios = require('axios');

async function testGemini() {
  const GEMINI_API_KEY = 'AIzaSyDOtSQlpWufuMJVPSDgSja8QtZDMDFGL7U';
  const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
  const GEMINI_MODEL = 'gemini-2.5-flash';
  
  const url = `${GEMINI_BASE_URL}/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;
  
  try {
    const res = await axios.post(url, {
      contents: [{ role: 'user', parts: [{ text: 'Hello' }] }]
    });
    console.log("SUCCESS:", res.data.candidates[0].content.parts[0].text);
  } catch (error) {
    console.error("ERROR:", error.response ? error.response.data : error.message);
  }
}

testGemini();
