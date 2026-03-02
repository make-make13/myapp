const { execSync } = require('child_process');
try {
    const out = execSync('python3 -m pip --version');
    console.log(out.toString());
} catch (e) {
    console.error(e.message);
}
