const User = require('../Models/User');

const ADMIN_ROLE = 'Scout_Group_Leader';

const seedDefaultAdmin = async () => {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    console.warn('ADMIN_EMAIL ou ADMIN_PASSWORD manquant dans .env : admin par défaut non créé');
    return;
  }

  const existingAdmin = await User.findOne({ email });
  if (existingAdmin) {
    const hasAdminRole = Array.isArray(existingAdmin.roles) && existingAdmin.roles.includes(ADMIN_ROLE);
    // `role` singulier : ancien champ des comptes créés avant le multi-rôles.
    const update = { $unset: { role: 1 } };

    if (existingAdmin.status !== 'active' || !hasAdminRole) {
      update.$set = { status: 'active', roles: [ADMIN_ROLE] };
      // strict: false obligatoire pour retirer un champ absent du schéma actuel.
      await User.updateOne({ _id: existingAdmin._id }, update, { strict: false });
      console.log(`Admin par défaut réactivé (${email})`);
      return;
    }

    await User.updateOne({ _id: existingAdmin._id }, update, { strict: false });
    console.log(`Admin par défaut déjà présent (${email})`);
    return;
  }

  await User.create({
    firstName: process.env.ADMIN_FIRSTNAME || 'Scout',
    lastName: process.env.ADMIN_LASTNAME || 'Admin',
    email,
    password,
    roles: [ADMIN_ROLE],
    status: 'active',
  });

  console.log(`Admin par défaut créé : ${email}`);
};

module.exports = seedDefaultAdmin;
