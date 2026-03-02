const { execSync } = require('child_process');
try {
    const out = execSync('pip3 --version');
    console.log(out.toString());
} catch (e) {
    console.error(e.message);
}
