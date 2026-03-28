async function verify() {
    const baseUrl = 'http://localhost:8000';

    console.log('Testing HEAD /health...');
    try {
        const headRes = await fetch(`${baseUrl}/health`, { method: 'HEAD' });
        console.log(`HEAD status: ${headRes.status}`);
        if (headRes.status === 200) {
            console.log('✅ HEAD /health returned 200 OK');
        } else {
            console.error(`❌ HEAD /health returned ${headRes.status}`);
            process.exit(1);
        }

        // Check if body is empty (fetch body is a readable stream, but for HEAD it should be null/empty)
        const text = await headRes.text();
        if (!text) {
            console.log('✅ HEAD response body is empty');
        } else {
            console.warn('⚠️ HEAD response body is NOT empty:', text);
        }

    } catch (err) {
        console.error('❌ HEAD request failed:', err);
        process.exit(1);
    }

    console.log('Testing GET /health...');
    try {
        const getRes = await fetch(`${baseUrl}/health`);
        console.log(`GET status: ${getRes.status}`);
        if (getRes.status === 200) {
            const data = await getRes.json();
            console.log('GET response:', data);
            if (data.status === 'ok') {
                console.log('✅ GET /health returned correct JSON');
            } else {
                console.error('❌ GET /health returned unexpected JSON');
                process.exit(1);
            }
        } else {
            console.error(`❌ GET /health returned ${getRes.status}`);
            process.exit(1);
        }
    } catch (err) {
        console.error('❌ GET request failed:', err);
        process.exit(1);
    }
}

verify();
