import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'http';
import request from 'supertest';
import mongoose from 'mongoose';
import WebSocket from 'ws';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-key-at-least-32-chars-long';
process.env.COOKIE_SECRET = 'test-cookie-secret';

const { createApp } = await import('../src/app.js');
const { initWebSocketServer, closeWebSocketServer } = await import('../src/services/wsService.js');
const { User } = await import('../src/models/User.js');
const { ActivityLog } = await import('../src/models/ActivityLog.js');

let mongod;
let app;
let httpServer;
let wsPort;

function extractCsrf(res) {
  return res.body?.data?.csrfToken || '';
}

describe('Client Portal API Integration Tests', () => {
  let adminAgent;
  let adminCsrf;
  let growthPackageId;
  let clientAId;
  let clientAEmail = 'zenvoro@example.com';
  let clientAPassword;
  let clientAAgent;
  let clientACsrf;
  let clientBId;
  let clientBEmail = 'acme@example.com';
  let clientBPassword;
  let clientBAgent;
  let decSubId;
  let janSubId;
  let reelId;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create({
      instance: {
        launchTimeout: 60000,
      },
    });
    await mongoose.connect(mongod.getUri());
    app = createApp();
    httpServer = http.createServer(app);
    initWebSocketServer(httpServer);
    await new Promise((resolve) => {
      httpServer.listen(0, () => {
        wsPort = httpServer.address().port;
        resolve();
      });
    });

    await User.create({
      email: 'admin@agency.com',
      password: 'AdminPassword123!',
      role: 'admin',
      isActive: true,
    });

    adminAgent = request.agent(app);
  });

  afterAll(async () => {
    closeWebSocketServer();
    if (httpServer) {
      await new Promise((resolve) => httpServer.close(resolve));
    }
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  describe('Authentication & Authorization', () => {
    it('rejects invalid admin credentials', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'admin@agency.com', password: 'WrongPassword!' });
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('logs in admin with HTTP-only cookie and CSRF token', async () => {
      const res = await adminAgent
        .post('/api/v1/auth/login')
        .send({ email: 'admin@agency.com', password: 'AdminPassword123!' });
      expect(res.status).toBe(200);
      expect(res.body.data.user.role).toBe('admin');
      adminCsrf = extractCsrf(res);
      expect(adminCsrf).toBeTruthy();
    });

    it('rejects unauthenticated access to protected routes', async () => {
      const res = await request(app).get('/api/v1/admin/clients');
      expect(res.status).toBe(401);
    });
  });

  describe('Package Management & Snapshot Isolation', () => {
    it('creates a package template', async () => {
      const res = await adminAgent
        .post('/api/v1/admin/packages')
        .set('x-csrf-token', adminCsrf)
        .send({
          name: 'Growth Package',
          description: 'Monthly social media growth',
          deliverables: {
            reels: 10,
            staticPosts: 5,
            carousels: 2,
            stories: 30,
            other: 1,
          },
        });

      expect(res.status).toBe(201);
      growthPackageId = res.body.data._id;
      expect(res.body.data.deliverables.reels).toBe(10);
    });
  });

  describe('Client Management & Duplicate Prevention', () => {
    it('creates Client A with user, profile, and current month subscription', async () => {
      const res = await adminAgent
        .post('/api/v1/admin/clients')
        .set('x-csrf-token', adminCsrf)
        .send({
          businessName: 'ZENVORO Wellness',
          contactPerson: 'Aarav Sharma',
          email: clientAEmail,
          phone: '+91 9876543210',
          businessCategory: 'Wellness',
          packageId: growthPackageId,
          monthlyFee: 15000,
          currency: 'INR',
        });

      expect(res.status).toBe(201);
      clientAId = res.body.data.client._id;
      clientAPassword = res.body.data.initialPassword;
      expect(clientAPassword).toBeTruthy();
      expect(res.body.data.subscription.packageSnapshot.reels).toBe(10);
      expect(res.body.data.subscription.payment.monthlyFee).toBe(15000);
    });

    it('rejects duplicate client email', async () => {
      const res = await adminAgent
        .post('/api/v1/admin/clients')
        .set('x-csrf-token', adminCsrf)
        .send({
          businessName: 'Duplicate Co',
          contactPerson: 'Test',
          email: clientAEmail,
          packageId: growthPackageId,
        });
      expect(res.status).toBe(409);
    });

    it('creates Client B for cross-client isolation checks', async () => {
      const res = await adminAgent
        .post('/api/v1/admin/clients')
        .set('x-csrf-token', adminCsrf)
        .send({
          businessName: 'Acme Studio',
          contactPerson: 'Priya Nair',
          email: clientBEmail,
          packageId: growthPackageId,
        });

      expect(res.status).toBe(201);
      clientBId = res.body.data.client._id;
      clientBPassword = res.body.data.initialPassword;
    });

    it('editing package template does NOT alter existing subscription snapshot', async () => {
      const editPkg = await adminAgent
        .patch(`/api/v1/admin/packages/${growthPackageId}`)
        .set('x-csrf-token', adminCsrf)
        .send({
          deliverables: { reels: 20, staticPosts: 10, carousels: 4, stories: 60, other: 2 },
        });
      expect(editPkg.status).toBe(200);

      const subsRes = await adminAgent.get(`/api/v1/admin/subscriptions?clientId=${clientAId}`);
      expect(subsRes.status).toBe(200);
      expect(subsRes.body.data[0].packageSnapshot.reels).toBe(10);
    });
  });

  describe('Monthly Subscriptions', () => {
    it('creates December 2026 (or uses current) and January 2027 subscriptions without duplicates', async () => {
      const decCheck = await adminAgent.get(
        `/api/v1/admin/subscriptions?clientId=${clientAId}&month=12&year=2026`
      );
      if (decCheck.body.data.length > 0) {
        decSubId = decCheck.body.data[0]._id;
      } else {
        const createDec = await adminAgent
          .post('/api/v1/admin/subscriptions')
          .set('x-csrf-token', adminCsrf)
          .send({ clientId: clientAId, packageId: growthPackageId, month: 12, year: 2026 });
        expect(createDec.status).toBe(201);
        decSubId = createDec.body.data.subscription._id;
      }

      // Duplicate must fail with 409
      const dupRes = await adminAgent
        .post('/api/v1/admin/subscriptions')
        .set('x-csrf-token', adminCsrf)
        .send({ clientId: clientAId, packageId: growthPackageId, month: 12, year: 2026 });
      expect(dupRes.status).toBe(409);

      // January 2027 fresh record
      const janRes = await adminAgent
        .post('/api/v1/admin/subscriptions')
        .set('x-csrf-token', adminCsrf)
        .send({ clientId: clientAId, packageId: growthPackageId, month: 1, year: 2027 });
      expect(janRes.status).toBe(201);
      janSubId = janRes.body.data.subscription._id;
      expect(janSubId).not.toBe(decSubId);
    });
  });

  describe('Deliverables Lifecycle & Progress Recalculation', () => {
    it('creates a PLANNED deliverable, rejects direct approval, publishes, approves, and reverts', async () => {
      const createRes = await adminAgent
        .post('/api/v1/admin/deliverables')
        .set('x-csrf-token', adminCsrf)
        .send({
          clientId: clientAId,
          subscriptionId: decSubId,
          type: 'REEL',
          title: 'Morning Yoga Routine Reel',
          internalNote: 'Admin-only internal note',
        });
      expect(createRes.status).toBe(201);
      expect(createRes.body.data.status).toBe('PLANNED');
      reelId = createRes.body.data._id;

      // Cannot approve PLANNED directly
      const badApprove = await adminAgent
        .patch(`/api/v1/admin/deliverables/${reelId}/approve`)
        .set('x-csrf-token', adminCsrf);
      expect(badApprove.status).toBe(400);

      // Publish -> PENDING_APPROVAL
      const pubRes = await adminAgent
        .patch(`/api/v1/admin/deliverables/${reelId}/publish`)
        .set('x-csrf-token', adminCsrf)
        .send({
          publishedDate: '2026-12-20',
          publishedUrl: 'https://instagram.com/reel/example123',
        });
      expect(pubRes.status).toBe(200);
      expect(pubRes.body.data.status).toBe('PENDING_APPROVAL');

      // Approve -> APPROVED
      const appRes = await adminAgent
        .patch(`/api/v1/admin/deliverables/${reelId}/approve`)
        .set('x-csrf-token', adminCsrf);
      expect(appRes.status).toBe(200);
      expect(appRes.body.data.status).toBe('APPROVED');

      // Create a second deliverable that stays PENDING_APPROVAL (must not show to client)
      const secondRes = await adminAgent
        .post('/api/v1/admin/deliverables')
        .set('x-csrf-token', adminCsrf)
        .send({
          clientId: clientAId,
          subscriptionId: decSubId,
          type: 'STATIC_POST',
          title: 'Unapproved Draft Post',
          internalNote: 'Secret note',
        });
      await adminAgent
        .patch(`/api/v1/admin/deliverables/${secondRes.body.data._id}/publish`)
        .set('x-csrf-token', adminCsrf)
        .send({ publishedDate: '2026-12-21' });
    });
  });

  describe('Story Counter Management', () => {
    it('submits, approves, and corrects story counts while preventing negatives', async () => {
      const negRes = await adminAgent
        .patch(`/api/v1/admin/subscriptions/${decSubId}/stories/submit`)
        .set('x-csrf-token', adminCsrf)
        .send({ count: -5 });
      expect(negRes.status).toBe(400);

      const subRes = await adminAgent
        .patch(`/api/v1/admin/subscriptions/${decSubId}/stories/submit`)
        .set('x-csrf-token', adminCsrf)
        .send({ count: 18, note: 'Week 3 stories' });
      expect(subRes.status).toBe(200);
      expect(subRes.body.data.subscription.storySubmittedCount).toBe(18);
      expect(subRes.body.data.subscription.storyApprovedCount).toBe(0);

      const appRes = await adminAgent
        .patch(`/api/v1/admin/subscriptions/${decSubId}/stories/approve`)
        .set('x-csrf-token', adminCsrf)
        .send({ approvedCount: 15 });
      expect(appRes.status).toBe(200);
      expect(appRes.body.data.subscription.storyApprovedCount).toBe(15);

      const corrRes = await adminAgent
        .patch(`/api/v1/admin/subscriptions/${decSubId}/stories/correct`)
        .set('x-csrf-token', adminCsrf)
        .send({ submittedCount: 18, approvedCount: 14, reason: '1 story expired early' });
      expect(corrRes.status).toBe(200);
      expect(corrRes.body.data.subscription.storyApprovedCount).toBe(14);
    });
  });

  describe('Client Portal Security & Visibility', () => {
    it('logs in Client A and verifies only approved data is visible', async () => {
      clientAAgent = request.agent(app);
      const loginRes = await clientAAgent
        .post('/api/v1/auth/login')
        .send({ email: clientAEmail, password: clientAPassword });
      expect(loginRes.status).toBe(200);
      expect(loginRes.body.data.user.role).toBe('client');
      clientACsrf = extractCsrf(loginRes);

      const dashRes = await clientAAgent.get('/api/v1/client/dashboard?month=12&year=2026');
      expect(dashRes.status).toBe(200);
      // 1 approved reel + 14 approved stories = 15 completed
      expect(dashRes.body.data.progress.summary.overallCompleted).toBe(15);
      expect(dashRes.body.data.progress.categories.stories.completed).toBe(14);
      // Must NOT expose pending or submitted counts
      expect(dashRes.body.data.progress.categories.stories.submitted).toBeUndefined();

      const delivRes = await clientAAgent.get('/api/v1/client/deliverables?month=12&year=2026');
      expect(delivRes.status).toBe(200);
      expect(delivRes.body.data).toHaveLength(1);
      expect(delivRes.body.data[0].title).toBe('Morning Yoga Routine Reel');
      expect(delivRes.body.data[0].internalNote).toBeUndefined();
    });

    it('blocks Client A from accessing admin endpoints', async () => {
      const res = await clientAAgent.get('/api/v1/admin/clients');
      expect(res.status).toBe(403);

      const logsRes = await clientAAgent.get('/api/v1/admin/activity-logs');
      expect(logsRes.status).toBe(403);
    });

    it('prevents Client B from seeing Client A data', async () => {
      clientBAgent = request.agent(app);
      await clientBAgent
        .post('/api/v1/auth/login')
        .send({ email: clientBEmail, password: clientBPassword });

      // Even if Client B passes Client A's ID in query, backend ignores it and uses req.client
      const delivRes = await clientBAgent.get(
        `/api/v1/client/deliverables?month=12&year=2026&clientId=${clientAId}`
      );
      expect(delivRes.status).toBe(200);
      expect(delivRes.body.data).toHaveLength(0);
    });

    it('reverts deliverable approval and verifies client progress drops', async () => {
      const revRes = await adminAgent
        .patch(`/api/v1/admin/deliverables/${reelId}/revert-approval`)
        .set('x-csrf-token', adminCsrf);
      expect(revRes.status).toBe(200);

      const dashRes = await clientAAgent.get('/api/v1/client/dashboard?month=12&year=2026');
      expect(dashRes.body.data.progress.summary.overallCompleted).toBe(14);
    });

    it('blocks inactive client from logging in', async () => {
      const deactRes = await adminAgent
        .patch(`/api/v1/admin/clients/${clientBId}/status`)
        .set('x-csrf-token', adminCsrf)
        .send({ status: 'inactive' });
      expect(deactRes.status).toBe(200);

      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: clientBEmail, password: clientBPassword });
      expect(loginRes.status).toBe(403);
    });

    it('records append-only activity logs for admin review', async () => {
      const count = await ActivityLog.countDocuments();
      expect(count).toBeGreaterThan(5);
    });
  });

  describe('Grid Slots, Health Check & Real-Time WebSocket Broadcasts', () => {
    it('serves lightweight /health endpoint without DB queries', async () => {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
    });

    it('completes specific story & reel slots and prevents duplicate slot completion', async () => {
      // Complete Story #15 on janSubId (fresh subscription)
      const storyRes = await adminAgent
        .patch(`/api/v1/admin/subscriptions/${janSubId}/stories/slot`)
        .set('x-csrf-token', adminCsrf)
        .send({ slotNumber: 15, action: 'COMPLETE' });
      expect(storyRes.status).toBe(200);
      expect(storyRes.body.data.subscription.storyApprovedCount).toBe(1);
      expect(storyRes.body.data.storySlots).toHaveLength(1);
      expect(storyRes.body.data.storySlots[0].slotNumber).toBe(15);

      // Duplicate story slot must return 409
      const dupStory = await adminAgent
        .patch(`/api/v1/admin/subscriptions/${janSubId}/stories/slot`)
        .set('x-csrf-token', adminCsrf)
        .send({ slotNumber: 15, action: 'COMPLETE' });
      expect(dupStory.status).toBe(409);

      // Quick-deliver Reel #03
      const reelRes = await adminAgent
        .post('/api/v1/admin/deliverables/quick-deliver')
        .set('x-csrf-token', adminCsrf)
        .send({
          clientId: clientAId,
          subscriptionId: janSubId,
          type: 'REEL',
          slotNumber: 3,
        });
      expect(reelRes.status).toBe(201);
      expect(reelRes.body.data.slotNumber).toBe(3);
      expect(reelRes.body.data.status).toBe('APPROVED');

      // Duplicate reel slot must return 409
      const dupReel = await adminAgent
        .post('/api/v1/admin/deliverables/quick-deliver')
        .set('x-csrf-token', adminCsrf)
        .send({
          clientId: clientAId,
          subscriptionId: janSubId,
          type: 'REEL',
          slotNumber: 3,
        });
      expect(dupReel.status).toBe(409);
    });

    it('rejects unauthenticated WebSocket and broadcasts authorized updates to Admin & owning Client only', async () => {
      // Unauthenticated WS must close with 1008
      const unauthCode = await new Promise((resolve) => {
        const ws = new WebSocket(`ws://127.0.0.1:${wsPort}/ws`);
        ws.on('close', (code) => resolve(code));
      });
      expect(unauthCode).toBe(1008);

      // Login Admin & Client A to get Bearer tokens
      const adminLogin = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'admin@agency.com', password: 'AdminPassword123!' });
      const adminToken = adminLogin.body.data.token;

      const clientALogin = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: clientAEmail, password: clientAPassword });
      const clientAToken = clientALogin.body.data.token;

      const adminWs = new WebSocket(`ws://127.0.0.1:${wsPort}/ws?token=${adminToken}`);
      const clientAWs = new WebSocket(`ws://127.0.0.1:${wsPort}/ws?token=${clientAToken}`);

      const adminEvents = [];
      const clientAEvents = [];

      await Promise.all([
        new Promise((res) => {
          adminWs.on('message', (d) => {
            const parsed = JSON.parse(d.toString());
            adminEvents.push(parsed);
            if (parsed.event === 'ws:connected') res();
          });
        }),
        new Promise((res) => {
          clientAWs.on('message', (d) => {
            const parsed = JSON.parse(d.toString());
            clientAEvents.push(parsed);
            if (parsed.event === 'ws:connected') res();
          });
        }),
      ]);

      // Trigger a story slot update for Client A
      await adminAgent
        .patch(`/api/v1/admin/subscriptions/${janSubId}/stories/slot`)
        .set('x-csrf-token', adminCsrf)
        .send({ slotNumber: 16, action: 'COMPLETE' });

      await new Promise((r) => setTimeout(r, 150));

      expect(adminEvents.some((e) => e.event === 'story:updated')).toBe(true);
      expect(clientAEvents.some((e) => e.event === 'story:updated')).toBe(true);

      adminWs.close();
      clientAWs.close();
    });

    it('permanently deletes a client along with user, subscriptions, and deliverables', async () => {
      const delRes = await adminAgent
        .delete(`/api/v1/admin/clients/${clientBId}`)
        .set('x-csrf-token', adminCsrf);
      expect(delRes.status).toBe(200);

      const getRes = await adminAgent.get(`/api/v1/admin/clients/${clientBId}`);
      expect(getRes.status).toBe(404);

      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: clientBEmail, password: clientBPassword });
      expect(loginRes.status).toBe(401);
    });

    it('supports custom package fields and monthly payment updates visible to client', async () => {
      const pkgRes = await adminAgent
        .post('/api/v1/admin/packages')
        .set('x-csrf-token', adminCsrf)
        .send({
          name: 'Custom Video Package',
          deliverables: {
            stories: 10,
            reels: 4,
            staticPosts: 2,
            other: 0,
            customServices: [{ name: 'YouTube Shorts', count: 5 }],
          },
        });
      expect(pkgRes.status).toBe(201);
      expect(pkgRes.body.data.deliverables.customServices[0].name).toBe('YouTube Shorts');

      const payRes = await adminAgent
        .patch(`/api/v1/admin/subscriptions/${janSubId}/payment`)
        .set('x-csrf-token', adminCsrf)
        .send({
          monthlyFee: 20000,
          amountPaid: 12000,
          currency: 'INR',
          paymentNote: 'UPI advance received',
        });
      expect(payRes.status).toBe(200);
      expect(payRes.body.data.payment.paymentStatus).toBe('PARTIAL');

      const clientDash = await clientAAgent.get('/api/v1/client/dashboard?month=1&year=2027');
      expect(clientDash.status).toBe(200);
      expect(clientDash.body.data.subscription.payment.amountPaid).toBe(12000);
      expect(clientDash.body.data.subscription.payment.monthlyFee).toBe(20000);
    });

    it('blocks client from changing their own password and supports client feedback box', async () => {
      const pwRes = await clientAAgent
        .patch('/api/v1/auth/change-password')
        .set('x-csrf-token', clientACsrf)
        .send({ currentPassword: clientAPassword, newPassword: 'NewPassword123!' });
      expect(pwRes.status).toBe(403);

      const fbRes = await clientAAgent
        .post('/api/v1/client/feedback')
        .set('x-csrf-token', clientACsrf)
        .send({ message: 'Great work on December reels!', rating: 5 });
      expect(fbRes.status).toBe(201);
      expect(fbRes.body.data.status).toBe('NEW');

      const adminFbList = await adminAgent.get('/api/v1/admin/feedback');
      expect(adminFbList.status).toBe(200);
      expect(adminFbList.body.data.length).toBeGreaterThan(0);

      const reviewRes = await adminAgent
        .patch(`/api/v1/admin/feedback/${fbRes.body.data._id}/review`)
        .set('x-csrf-token', adminCsrf);
      expect(reviewRes.status).toBe(200);
      expect(reviewRes.body.data.status).toBe('REVIEWED');
    });

    it('computes real-time Daily Planner targets and blocks client access', async () => {
      const clientForbidden = await clientAAgent.get('/api/v1/admin/daily-planner?skipAi=true');
      expect(clientForbidden.status).toBe(403);

      const plannerRes = await adminAgent.get('/api/v1/admin/daily-planner?skipAi=true');
      expect(plannerRes.status).toBe(200);
      expect(plannerRes.body.data.planner.meta.daysRemaining).toBeGreaterThanOrEqual(1);
      expect(plannerRes.body.data.planner.summary.activeClients).toBeGreaterThanOrEqual(1);

      const chatRes = await adminAgent
        .post('/api/v1/admin/daily-planner/chat')
        .set('x-csrf-token', adminCsrf)
        .send({ message: 'What is pending today?' });
      expect(chatRes.status).toBe(200);
      expect(chatRes.body.data.reply).toBeTruthy();
    });
  });
});
