// /home/fitlhu-fai/htdocs/fai.fitlhu.com/TaskMaestro/ecosystem.config.js
module.exports = {
    apps: [
        {
            name: 'taskmaestro',
            cwd: '/home/fitlhu-fai/htdocs/fai.fitlhu.com/TaskMaestro',
            script: 'node_modules/next/dist/bin/next',
            args: 'start -p 3031', // đổi port nếu cần
            env: {
                NODE_ENV: 'production'
            }
        }
    ]
};
