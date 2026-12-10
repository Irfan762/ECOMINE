const mongoose = require('mongoose');
const dotenv = require('dotenv');
const dns = require('dns');

try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (e) {}

dotenv.config();

const User = require('./models/User');
const Assessment = require('./models/Assessment');
const LCA_ENGINE = require('./utils/lcaEngine');

async function seed() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    let user = await User.findOne({ email: 'test@ecomine.com' });
    if (!user) {
      user = new User({
        name: 'Irfan Khan',
        email: 'test@ecomine.com',
        password: 'Test@123',
        company: 'Tata Metallurgical & EcoMine Industries',
        role: 'admin',
        subscriptionTier: 'enterprise',
        subscriptionStatus: 'active'
      });
      await user.save();
      console.log('✅ Created demo user test@ecomine.com');
    } else {
      user.subscriptionStatus = 'active';
      user.subscriptionTier = 'enterprise';
      user.role = 'admin';
      await user.save();
      console.log('✅ Updated demo user to active');
    }

    const count = await Assessment.countDocuments({ userId: user._id });
    if (count === 0) {
      const inputs = {
        metalType: 'aluminum',
        productionRoute: 'primary',
        oreGrade: 2.5,
        gridZone: 'india_coal_belt',
        transportMode: 'rail',
        processingRoute: 'pyrometallurgy',
        productionCapacity: 150000,
        recycledContentPct: 5,
        recycleRateEOL: 75,
        productLifeYrs: 25,
        dataQualityScore: 2,
        carbonCreditPriceUSD: 18
      };

      const results = LCA_ENGINE.runFullLCA(inputs);

      const assessment = new Assessment({
        userId: user._id,
        metalType: 'aluminum',
        productionRoute: 'primary',
        oreGrade: 2.5,
        productionCapacity: 150000,
        location: 'india',
        energyMix: 'coal_heavy',
        processingRoute: 'pyrometallurgy',
        results: results,
        modelUsed: 'Ensemble Random Forest (95.8% R²)',
        dataQuality: 'ISO 14044 Tier 1 Primary'
      });

      await assessment.save();
      console.log('✅ Seeded baseline primary aluminium assessment');
    }

    process.exit(0);
  } catch (err) {
    console.error('Seed error:', err);
    process.exit(1);
  }
}

seed();
