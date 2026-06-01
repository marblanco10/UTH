// netlify/functions/ai-connect.js
// Endpoint serverless que maneja llamadas seguras a OpenAI y Gemini
// Las API keys se configuran como variables de entorno en el dashboard de Netlify

exports.handler = async (event) => {
  // Solo POST
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: 'Method not allowed' })
    };
  }

  try {
    const { provider, prompt } = JSON.parse(event.body || '{}');

    if (!prompt) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Prompt requerido' })
      };
    }

    let result;

    if (provider === 'openai') {
      result = await callOpenAI(prompt);
    } else if (provider === 'gemini') {
      result = await callGemini(prompt);
    } else {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Provider inválido. Use "openai" o "gemini".' })
      };
    }

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      },
      body: JSON.stringify({ result })
    };

  } catch (err) {
    console.error('Error en ai-connect:', err);
    return {
      statusCode: 500,
      body: JSON.stringify({
        error: err.message || 'Error procesando la solicitud'
      })
    };
  }
};

async function callOpenAI(prompt) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY no configurada en el servidor');
  }

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: 'gpt-4o',
      messages: [
        {
          role: 'system',
          content: 'Eres un facilitador metodológico riguroso. Tu única tarea es identificar conexiones entre aportes EXPLÍCITAMENTE listados por el usuario. REGLA INVIOLABLE: NUNCA inventes contexto, organizaciones, programas, cifras o entidades que no estén literalmente escritos en los aportes del usuario. NO uses memoria de demos previos. NO completes con conocimiento general sobre las organizaciones mencionadas. Si un aporte dice solo "apoyo a la juventud", tu propuesta debe basarse EXCLUSIVAMENTE en esa frase, no inventar programas específicos. Responde SOLO con JSON válido siguiendo el esquema indicado.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.3,
      response_format: { type: 'json_object' }
    })
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(err.error?.message || `Error OpenAI HTTP ${response.status}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

async function callGemini(prompt) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY no configurada en el servidor');
  }

  const systemContext = 'Eres un facilitador metodológico riguroso. Tu única tarea es identificar conexiones entre aportes EXPLÍCITAMENTE listados por el usuario. REGLA INVIOLABLE: NUNCA inventes contexto, organizaciones, programas, cifras o entidades que no estén literalmente escritos en los aportes del usuario. NO uses memoria de demos previos. NO completes con conocimiento general sobre las organizaciones mencionadas. Si un aporte dice solo "apoyo a la juventud", tu propuesta debe basarse EXCLUSIVAMENTE en esa frase, no inventar programas específicos. Responde SOLO con JSON válido siguiendo el esquema indicado.';

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-pro:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemContext }] },
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: 'application/json'
        }
      })
    }
  );

  if (!response.ok) {
    const err = await response.json();
    throw new Error(err.error?.message || `Error Gemini HTTP ${response.status}`);
  }

  const data = await response.json();
  return data.candidates[0].content.parts[0].text;
}
