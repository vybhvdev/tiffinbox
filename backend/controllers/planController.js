const PlanConfig = require('../models/PlanConfig');

// Public: returns plan details and operator settings (fallback defaults if unseeded).
exports.getPlans = async (req, res) => {
  try {
    const { plans, settings } = await PlanConfig.getConfig();
    res.json({
      success: true,
      plans: PlanConfig.withPerMeal(plans),
      settings
    });
  } catch (error) {
    console.error('Get plans error:', error);
    res.json({
      success: true,
      plans: PlanConfig.withPerMeal(PlanConfig.defaultPlans()),
      settings: PlanConfig.defaultSettings(),
      fallback: true
    });
  }
};

const parseIntegerField = (value) => {
  if (typeof value === 'string' && value.trim() !== '') return Number(value);
  return value;
};

// Admin: updates plan names/meals/prices (ids stay fixed) and/or operator settings.
exports.updatePlans = async (req, res) => {
  try {
    const body = req.body || {};
    const incoming = body.plans;
    const incomingSettings = body.settings;
    const hasPlans = incoming !== undefined;
    const hasSettings = incomingSettings !== undefined;

    if (!hasPlans && !hasSettings) {
      return res.status(400).json({
        success: false,
        message: 'Provide a plans array and/or settings object to update'
      });
    }

    const planUpdates = {};
    if (hasPlans) {
      if (!Array.isArray(incoming) || incoming.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Provide a non-empty plans array with { id, name, meals, price } entries'
        });
      }

      for (const entry of incoming) {
        const id = entry && typeof entry.id === 'string' ? entry.id.trim() : '';
        if (!PlanConfig.PLAN_IDS.includes(id)) {
          return res.status(400).json({
            success: false,
            message: `Unknown plan id: ${id || '(missing)'}. Valid plans: ${PlanConfig.PLAN_IDS.join(', ')}`
          });
        }
        if (planUpdates[id]) {
          return res.status(400).json({ success: false, message: `Duplicate plan id: ${id}` });
        }

        const fields = {};
        if (entry.name !== undefined) {
          const name = typeof entry.name === 'string' ? entry.name.trim() : '';
          if (!name || name.length > 40) {
            return res.status(400).json({
              success: false,
              message: `Name for ${id} must be a non-empty string of at most 40 characters`
            });
          }
          fields.name = name;
        }
        if (entry.meals !== undefined) {
          const meals = parseIntegerField(entry.meals);
          if (typeof meals !== 'number' || !Number.isInteger(meals) || meals < 1 || meals > 365) {
            return res.status(400).json({
              success: false,
              message: `Meals for ${id} must be a whole number between 1 and 365`
            });
          }
          fields.meals = meals;
        }
        if (entry.price !== undefined) {
          const price = parseIntegerField(entry.price);
          if (typeof price !== 'number' || !Number.isFinite(price) || !Number.isInteger(price) || price < 1 || price > 1000000) {
            return res.status(400).json({
              success: false,
              message: `Price for ${id} must be a positive whole number (in INR)`
            });
          }
          fields.price = price;
        }
        if (Object.keys(fields).length === 0) {
          return res.status(400).json({
            success: false,
            message: `Provide at least one of name, meals or price for ${id}`
          });
        }
        planUpdates[id] = fields;
      }
    }

    const settingsUpdates = {};
    if (hasSettings) {
      if (!incomingSettings || typeof incomingSettings !== 'object' || Array.isArray(incomingSettings)) {
        return res.status(400).json({ success: false, message: 'settings must be an object' });
      }
      if (incomingSettings.pauseCutoff !== undefined) {
        const cutoff = typeof incomingSettings.pauseCutoff === 'string' ? incomingSettings.pauseCutoff.trim() : '';
        if (!PlanConfig.isValidCutoff(cutoff)) {
          return res.status(400).json({
            success: false,
            message: 'pauseCutoff must be in 24-hour HH:MM format (e.g. 09:30)'
          });
        }
        settingsUpdates.pauseCutoff = cutoff;
      }
      if (incomingSettings.businessName !== undefined) {
        const businessName = typeof incomingSettings.businessName === 'string' ? incomingSettings.businessName.trim() : '';
        if (!businessName || businessName.length > 60) {
          return res.status(400).json({
            success: false,
            message: 'businessName must be a non-empty string of at most 60 characters'
          });
        }
        settingsUpdates.businessName = businessName;
      }
      if (incomingSettings.supportPhone !== undefined) {
        if (typeof incomingSettings.supportPhone !== 'string') {
          return res.status(400).json({ success: false, message: 'supportPhone must be a string' });
        }
        const supportPhone = incomingSettings.supportPhone.trim();
        if (supportPhone.length > 25) {
          return res.status(400).json({ success: false, message: 'supportPhone must be at most 25 characters' });
        }
        settingsUpdates.supportPhone = supportPhone;
      }
      if (incomingSettings.defaultDeliveryTime !== undefined) {
        const deliveryTime = typeof incomingSettings.defaultDeliveryTime === 'string'
          ? incomingSettings.defaultDeliveryTime.trim()
          : '';
        if (!deliveryTime || deliveryTime.length > 60) {
          return res.status(400).json({
            success: false,
            message: 'defaultDeliveryTime must be a non-empty string of at most 60 characters'
          });
        }
        settingsUpdates.defaultDeliveryTime = deliveryTime;
      }
      if (Object.keys(settingsUpdates).length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Provide at least one of pauseCutoff, businessName, supportPhone or defaultDeliveryTime'
        });
      }
    }

    const current = await PlanConfig.getConfig();
    const mergedPlans = current.plans.map((plan) => ({
      ...plan,
      ...(planUpdates[plan.id] || {})
    }));
    const mergedSettings = {
      ...current.settings,
      ...settingsUpdates
    };

    await PlanConfig.findOneAndUpdate(
      { key: 'default' },
      { $set: { plans: mergedPlans, settings: mergedSettings } },
      { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true }
    );

    res.json({
      success: true,
      message: 'Plan settings updated',
      plans: PlanConfig.withPerMeal(mergedPlans),
      settings: mergedSettings
    });
  } catch (error) {
    console.error('Update plans error:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to update plan settings' });
  }
};
