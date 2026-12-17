"use client"

import { useId } from "react"
import type { ItemPassive, ItemTemplate, Rarity } from "@/lib/game/types"
import { cn } from "@/lib/utils"
import artShardImg from "@/src/assets/images/art_shard_1796902177176.jpg"
import artCoinImg from "@/src/assets/images/art_coin_1796902177464.jpg"
import artScrollImg from "@/src/assets/images/art_scroll_1796902176917.jpg"
import artRelicImg from "@/src/assets/images/art_relic_1796902178637.jpg"
import artGodshardImg from "@/src/assets/images/art_godshard_1796902179076.jpg"
import artCosmiceggImg from "@/src/assets/images/art_cosmicegg_1796902179011.jpg"
import artTimecrystalImg from "@/src/assets/images/art_timecrystal_1796902581605.jpg"
import artSoulflameImg from "@/src/assets/images/art_soulflame_1796902974881.jpg"
import artGenesisImg from "@/src/assets/images/art_genesis_1796902583041.jpg"
import pMinorImg from "@/src/assets/images/p_minor_1796902584710.jpg"
import pMinorManaImg from "@/src/assets/images/p_minor_mana_1796902972679.jpg"
import pRageImg from "@/src/assets/images/p_rage_1796902583874.jpg"
import pMediumImg from "@/src/assets/images/p_medium_1796903119786.jpg"
import pMajorImg from "@/src/assets/images/p_major_1796903121998.jpg"
import pHasteImg from "@/src/assets/images/p_haste_1796903121137.jpg"
import pIronImg from "@/src/assets/images/p_iron_1796903121485.jpg"
import pRegenImg from "@/src/assets/images/p_regen_1796903122216.jpg"
import pShieldImg from "@/src/assets/images/p_shield_1796903122261.jpg"
import pMediumManaImg from "@/src/assets/images/p_medium_mana_1796903315262.jpg"
import pMajorManaImg from "@/src/assets/images/p_major_mana_1796903315914.jpg"
import pElixirImg from "@/src/assets/images/p_elixir_1796903316455.jpg"
import pGodbloodImg from "@/src/assets/images/p_godblood_1796903317558.jpg"
import pLuckSmallImg from "@/src/assets/images/p_luck_small_1796903315580.jpg"
import pLuckMediumImg from "@/src/assets/images/p_luck_medium_1796903318377.jpg"
import pLuckLargeImg from "@/src/assets/images/p_luck_large_1796903648024.jpg"
import wShortswordImg from "@/src/assets/images/w_shortsword_1796903646179.jpg"
import wWoodbowImg from "@/src/assets/images/w_woodbow_1796903646888.jpg"
import wAppstaffImg from "@/src/assets/images/w_appstaff_1796903648733.jpg"
import wIrondaggerImg from "@/src/assets/images/w_irondagger_1796903648138.jpg"
import wWoodclubImg from "@/src/assets/images/w_woodclub_1796903651335.jpg"
import wBonewandImg from "@/src/assets/images/w_bonewand_1796903845175.jpg"
import wBruteaxeImg from "@/src/assets/images/w_bruteaxe_1796903847168.jpg"
import wChannelwandImg from "@/src/assets/images/w_channelwand_1796903847005.jpg"
import wMirrordaggerImg from "@/src/assets/images/w_mirrordagger_1796903848692.jpg"
import wGuardswornImg from "@/src/assets/images/w_guardsworn_1796903847569.jpg"
import wSteelbladeImg from "@/src/assets/images/w_steelblade_1796903847612.jpg"
import wArcanewandImg from "@/src/assets/images/w_arcanewand_1796905619169.jpg"
import wHuntbowImg from "@/src/assets/images/w_huntbow_1796905620127.jpg"
import wFlamebladeImg from "@/src/assets/images/w_flameblade_1796905619209.jpg"
import wVenomtoothImg from "@/src/assets/images/w_venomtooth_1796905620565.jpg"
import wThundermaceImg from "@/src/assets/images/w_thundermace_1796905621205.jpg"
import wVitalbreakerImg from "@/src/assets/images/w_vitalbreaker_1796905621783.jpg"
import wResonancebowImg from "@/src/assets/images/w_resonancebow_1796905824620.jpg"
import wShardstaffImg from "@/src/assets/images/w_shardstaff_1796905825538.jpg"
import wSilentedgeImg from "@/src/assets/images/w_silentedge_1796905824157.jpg"
import wShieldchantImg from "@/src/assets/images/w_shieldchant_1796905826044.jpg"
import wCounterfistImg from "@/src/assets/images/w_counterfist_1796905825277.jpg"
import wDragonfangImg from "@/src/assets/images/w_dragonfang_1796905826366.jpg"
import wVoidstaffImg from "@/src/assets/images/w_voidstaff_1796906259239.jpg"
import wExecutionerImg from "@/src/assets/images/w_executioner_1796906259289.jpg"
import wFrostlanceImg from "@/src/assets/images/w_frostlance_1796906259979.jpg"
import wRunehammerImg from "@/src/assets/images/w_runehammer_1796906260755.jpg"
import wWarbountyImg from "@/src/assets/images/w_warbounty_1796906260789.jpg"
import wSoulcapacitorImg from "@/src/assets/images/w_soulcapacitor_1796906261741.jpg"
import wVeteranbladeImg from "@/src/assets/images/w_veteranblade_1796906420425.jpg"
import wTwinbladeImg from "@/src/assets/images/w_twinblade_1796906421993.jpg"
import wHeatblastImg from "@/src/assets/images/w_heatblast_1796906420445.jpg"
import wWarlanceImg from "@/src/assets/images/w_warlance_1796906423220.jpg"
import wSilentbowImg from "@/src/assets/images/w_silentbow_1796906422493.jpg"
import wSunbladeImg from "@/src/assets/images/w_sunblade_1796906422512.jpg"
import wMoonglaiveImg from "@/src/assets/images/w_moonglaive_1796906924155.jpg"
import wStormcallerImg from "@/src/assets/images/w_stormcaller_1796906924966.jpg"
import wSunderaxeImg from "@/src/assets/images/w_sunderaxe_1796906924911.jpg"
import wNullbladeImg from "@/src/assets/images/w_nullblade_1796906925428.jpg"
import wVitalbladeImg from "@/src/assets/images/w_vitalblade_1796906925524.jpg"
import wVoidmirrorImg from "@/src/assets/images/w_voidmirror_1796906925693.jpg"
import wHeadhunterImg from "@/src/assets/images/w_headhunter_1796907132586.jpg"
import wAbsorbhammerImg from "@/src/assets/images/w_absorbhammer_1796907132963.jpg"
import wCritstormImg from "@/src/assets/images/w_critstorm_1796907133798.jpg"
import wYinyangImg from "@/src/assets/images/w_yinyang_1796907134785.jpg"
import wMarkerbowImg from "@/src/assets/images/w_markerbow_1796907134471.jpg"
import wAllywandImg from "@/src/assets/images/w_allywand_1796907134142.jpg"
import wGodreaverImg from "@/src/assets/images/w_godreaver_1796910456981.jpg"
import wChaosrendImg from "@/src/assets/images/w_chaosrend_1796910455191.jpg"
import wCrescentbladeImg from "@/src/assets/images/w_crescentblade_1796910455718.jpg"
import wAbyssalImg from "@/src/assets/images/w_abyssal_1796910454870.jpg"
import wVoidabsorberImg from "@/src/assets/images/w_voidabsorber_1796910456861.jpg"
import aClothrobeImg from "@/src/assets/images/a_clothrobe_u_1797295160721.jpg"
import aLeatherImg from "@/src/assets/images/a_leather_u_1797295160468.jpg"
import aStuddedImg from "@/src/assets/images/a_studded_u_1797295160030.jpg"
import aApprenticerobeImg from "@/src/assets/images/a_apprenticerobe_u_1797295161913.jpg"
import aHuntervestImg from "@/src/assets/images/a_huntervest_u_1797295160923.jpg"
import aChainImg from "@/src/assets/images/a_chain_u_1797295162721.jpg"
import aSilkrobeImg from "@/src/assets/images/a_silkrobe_1797295421869.jpg"
import aBrigandineImg from "@/src/assets/images/a_brigandine_1797295421725.jpg"
import aThornmailImg from "@/src/assets/images/a_thornmail_1797295422166.jpg"
import aPlateImg from "@/src/assets/images/a_plate_1797295421999.jpg"
import aArcanevestImg from "@/src/assets/images/a_arcanevest_1797295422924.jpg"
import aPhoenixmailImg from "@/src/assets/images/a_phoenixmail_1797295423142.jpg"
import aObsidianplateImg from "@/src/assets/images/a_obsidianplate_1797296165528.jpg"
import aDragonscaleImg from "@/src/assets/images/a_dragonscale_1797296166440.jpg"
import aEternalbastionImg from "@/src/assets/images/a_eternalbastion_1797296166718.jpg"
import aThornedaegisImg from "@/src/assets/images/a_thornedaegis_1797296167475.jpg"
import aIronfortressImg from "@/src/assets/images/a_ironfortress_1797296168094.jpg"
import aVoidplateImg from "@/src/assets/images/a_voidplate_1797296168737.jpg"
import aDawnwardImg from "@/src/assets/images/a_dawnward_1797296517293.jpg"
import aMirrorplateImg from "@/src/assets/images/a_mirrorplate_1797296517954.jpg"
import aSoulshieldImg from "@/src/assets/images/a_soulshield_1797296518255.jpg"
import aVengefulImg from "@/src/assets/images/a_vengeful_1797296518138.jpg"
import aChronoplateImg from "@/src/assets/images/a_chronoplate_1797296519142.jpg"
import aCelestialImg from "@/src/assets/images/a_celestial_1797296518831.jpg"
import aPhantomWrapImg from "@/src/assets/images/a_phantom_wrap_1797297336779.jpg"
import aSoulweaveImg from "@/src/assets/images/a_soulweave_1797297337411.jpg"
import aPrismaticImg from "@/src/assets/images/a_prismatic_1797297337621.jpg"
import aIronwrathImg from "@/src/assets/images/a_ironwrath_1797297336644.jpg"
import aLifeanchorImg from "@/src/assets/images/a_lifeanchor_1797297337012.jpg"
import aFortressImg from "@/src/assets/images/a_fortress_1797297338441.jpg"
import aSoulbondImg from "@/src/assets/images/a_soulbond_1797298184293.jpg"
import tAmuletImg from "@/src/assets/images/t_amulet_v2_1797298601335.jpg"
import tCopperringImg from "@/src/assets/images/t_copperring_1797298184760.jpg"
import tIronpendantImg from "@/src/assets/images/t_ironpendant_v2_1797298602857.jpg"
import tSilverearringImg from "@/src/assets/images/t_silverearring_1797298184303.jpg"
import aNullplateImg from "@/src/assets/images/a_nullplate_v3_1797299310460.jpg"
import tRunicstoneImg from "@/src/assets/images/t_runicstone_v2_1797299365030.jpg"
import tFocusringImg from "@/src/assets/images/t_focusring_1797299312429.jpg"
import tBloodbandImg from "@/src/assets/images/t_bloodband_1797299310965.jpg"
import tSwiftbandImg from "@/src/assets/images/t_swiftband_1797299311078.jpg"
import tWarpendantImg from "@/src/assets/images/t_warpendant_1797299313002.jpg"
import tSwiftcloakImg from "@/src/assets/images/t_swiftcloak_1797300043091.jpg"
import tManaprismImg from "@/src/assets/images/t_manaprism_1797300044690.jpg"
import tBloodgemImg from "@/src/assets/images/t_bloodgem_1797300044239.jpg"
import tGuardianbroochImg from "@/src/assets/images/t_guardianbrooch_1797300044180.jpg"
import tPhoenixfeatherImg from "@/src/assets/images/t_phoenixfeather_1797300043515.jpg"
import tDragoneyeImg from "@/src/assets/images/t_dragoneye_1797300044073.jpg"
import tStormcrownImg from "@/src/assets/images/t_stormcrown_1797300420500.jpg"
import tWindmarkImg from "@/src/assets/images/t_windmark_1797300419384.jpg"
import tVoidcrownImg from "@/src/assets/images/t_voidcrown_1797300420163.jpg"
import tSouljewelImg from "@/src/assets/images/t_souljewel_1797300420152.jpg"
import tDualcoreImg from "@/src/assets/images/t_dualcore_1797300419857.jpg"
import tEyeofcosmosImg from "@/src/assets/images/t_eyeofcosmos_1797300421573.jpg"
import tSlayerSealImg from "@/src/assets/images/t_slayer_seal_1797355361053.jpg"
import tVoidPrismImg from "@/src/assets/images/t_void_prism_1797300587357.jpg"
import tGhostTrophyImg from "@/src/assets/images/t_ghost_trophy_1797300587235.jpg"
import tMirrorAmuletImg from "@/src/assets/images/t_mirror_amulet_1797355363326.jpg"
import tPantheonMarkImg from "@/src/assets/images/t_pantheon_mark_1797355363261.jpg"
import tReversalMirrorImg from "@/src/assets/images/t_reversal_mirror_1797300588087.jpg"
import tTemporalGemImg from "@/src/assets/images/t_temporal_gem_1797355481861.jpg"
import tAetherCoreImg from "@/src/assets/images/t_aether_core_1797355482669.jpg"
import tSupremacyCrownImg from "@/src/assets/images/t_supremacy_crown_1797355483625.jpg"
import tVoidEyeImg from "@/src/assets/images/t_void_eye_1797355481231.jpg"
import tAutoultTImg from "@/src/assets/images/t_autoult_t_1797355484501.jpg"
import tAutoultDImg from "@/src/assets/images/t_autoult_d_1797355485772.jpg"
import tAutoultPImg from "@/src/assets/images/t_autoult_p_1797355622260.jpg"
import tPhoenixTImg from "@/src/assets/images/t_phoenix_t_1797355622688.jpg"
import tPhoenixDImg from "@/src/assets/images/t_phoenix_d_1797355624851.jpg"
import tPhoenixPImg from "@/src/assets/images/t_phoenix_p_1797355624093.jpg"
import wParadoxstaffImg from "@/src/assets/images/w_paradoxstaff_1797355624542.jpg"
import wStarforgeImg from "@/src/assets/images/w_starforge_1797355626436.jpg"
import wReflectionstaffImg from "@/src/assets/images/w_reflectionstaff_1797355799979.jpg"
import wGodslayerImg from "@/src/assets/images/w_godslayer_1797355800044.jpg"
import wSouldrainImg from "@/src/assets/images/w_souldrain_1797355799624.jpg"
import wChainlightningImg from "@/src/assets/images/w_chainlightning_1797355798536.jpg"
import wEchobladeImg from "@/src/assets/images/w_echoblade_1797355800209.jpg"
import wJudgmentImg from "@/src/assets/images/w_judgment_1797355802543.jpg"
import wRealityfractureImg from "@/src/assets/images/w_realityfracture_1797355968798.jpg"
import wTwinsoulImg from "@/src/assets/images/w_twinsoul_1797355968873.jpg"
import wWorldenderImg from "@/src/assets/images/w_worldender_1797355969807.jpg"
import wOmegaImg from "@/src/assets/images/w_omega_1797355970522.jpg"
import wFrenzybladeImg from "@/src/assets/images/w_frenzyblade_1797355970903.jpg"
import wDeathruneImg from "@/src/assets/images/w_deathrune_1797355970841.jpg"
import wBloodoathImg from "@/src/assets/images/w_bloodoath_1797356193527.jpg"
import wStormboltImg from "@/src/assets/images/w_stormbolt_1797356194486.jpg"
import wCursedgeImg from "@/src/assets/images/w_cursedge_1797356193199.jpg"
import wSouldrainTImg from "@/src/assets/images/w_souldrain_t_1797356195528.jpg"
import wDivinefrenzImg from "@/src/assets/images/w_divinefrenz_1797356195147.jpg"
import wTimewarpbladeImg from "@/src/assets/images/w_timewarpblade_1797356197976.jpg"
import wEchobladeDivineImg from "@/src/assets/images/w_echoblade_divine_v3_1797357005027.jpg"
import wDeathruneDivineImg from "@/src/assets/images/w_deathrune_divine_1797356449526.jpg"
import wBloodpactDivineImg from "@/src/assets/images/w_bloodpact_divine_v3_1797357004888.jpg"
import wPrimalfrenzyImg from "@/src/assets/images/w_primalfrenzy_v3_1797357005114.jpg"
import wPrimordialoathImg from "@/src/assets/images/w_primordialoath_1797356451760.jpg"
import wPrimalstormImg from "@/src/assets/images/w_primalstorm_v3_1797357005144.jpg"
import wDominionbladeImg from "@/src/assets/images/w_dominionblade_v2_1797358093486.jpg"
import wDeathpointImg from "@/src/assets/images/w_deathpoint_v2_1797358093685.jpg"
import wPiercingbowImg from "@/src/assets/images/w_piercingbow_v2_1797358096432.jpg"
import wSoulswapImg from "@/src/assets/images/w_soulswap_v2_1797358096531.jpg"
import wEarthpulseImg from "@/src/assets/images/w_earthpulse_v2_1797358096517.jpg"
import wGalaxystaffImg from "@/src/assets/images/w_galaxystaff_v2_1797358097570.jpg"
import wPainconverterImg from "@/src/assets/images/w_painconverter_v2_1797359289725.jpg"
import wPhantomcloneImg from "@/src/assets/images/w_phantomclone_v2_1797359290799.jpg"
import wTimereverseImg from "@/src/assets/images/w_timereverse_v2_1797359289676.jpg"
import wDelaybowImg from "@/src/assets/images/w_delaybow_v2_1797359291821.jpg"
import wGuardretributeImg from "@/src/assets/images/w_guardretribute_v2_1797359292533.jpg"
import wSymbiobladeImg from "@/src/assets/images/w_symbioblade_v2_1797359292652.jpg"
import wSpelleaterImg from "@/src/assets/images/w_spelleater_1797359850359.jpg"
import wLastbreathImg from "@/src/assets/images/w_lastbreath_1797359850823.jpg"
import wUltrachainImg from "@/src/assets/images/w_ultrachain_1797359855992.jpg"
import wHeartseekerImg from "@/src/assets/images/w_heartseeker_1797359856644.jpg"
import wLoopstaffImg from "@/src/assets/images/w_loopstaff_1797359855905.jpg"
import wShadowselfImg from "@/src/assets/images/w_shadowself_1797359857471.jpg"

const ITEM_CUSTOM_ART: Record<string, string> = {
  art_shard: artShardImg.src,
  art_coin: artCoinImg.src,
  art_scroll: artScrollImg.src,
  art_relic: artRelicImg.src,
  art_godshard: artGodshardImg.src,
  art_cosmicegg: artCosmiceggImg.src,
  art_timecrystal: artTimecrystalImg.src,
  art_soulflame: artSoulflameImg.src,
  art_genesis: artGenesisImg.src,
  p_minor: pMinorImg.src,
  p_minor_mana: pMinorManaImg.src,
  p_rage: pRageImg.src,
  p_medium: pMediumImg.src,
  p_major: pMajorImg.src,
  p_haste: pHasteImg.src,
  p_iron: pIronImg.src,
  p_regen: pRegenImg.src,
  p_shield: pShieldImg.src,
  p_medium_mana: pMediumManaImg.src,
  p_major_mana: pMajorManaImg.src,
  p_elixir: pElixirImg.src,
  p_godblood: pGodbloodImg.src,
  p_luck_small: pLuckSmallImg.src,
  p_luck_medium: pLuckMediumImg.src,
  p_luck_large: pLuckLargeImg.src,
  w_shortsword: wShortswordImg.src,
  w_woodbow: wWoodbowImg.src,
  w_appstaff: wAppstaffImg.src,
  w_irondagger: wIrondaggerImg.src,
  w_woodclub: wWoodclubImg.src,
  w_bonewand: wBonewandImg.src,
  w_bruteaxe: wBruteaxeImg.src,
  w_channelwand: wChannelwandImg.src,
  w_mirrordagger: wMirrordaggerImg.src,
  w_guardsworn: wGuardswornImg.src,
  w_steelblade: wSteelbladeImg.src,
  w_arcanewand: wArcanewandImg.src,
  w_huntbow: wHuntbowImg.src,
  w_flameblade: wFlamebladeImg.src,
  w_venomtooth: wVenomtoothImg.src,
  w_thundermace: wThundermaceImg.src,
  w_vitalbreaker: wVitalbreakerImg.src,
  w_resonancebow: wResonancebowImg.src,
  w_shardstaff: wShardstaffImg.src,
  w_silentedge: wSilentedgeImg.src,
  w_shieldchant: wShieldchantImg.src,
  w_counterfist: wCounterfistImg.src,
  w_dragonfang: wDragonfangImg.src,
  w_voidstaff: wVoidstaffImg.src,
  w_executioner: wExecutionerImg.src,
  w_frostlance: wFrostlanceImg.src,
  w_runehammer: wRunehammerImg.src,
  w_warbounty: wWarbountyImg.src,
  w_soulcapacitor: wSoulcapacitorImg.src,
  w_veteranblade: wVeteranbladeImg.src,
  w_twinblade: wTwinbladeImg.src,
  w_heatblast: wHeatblastImg.src,
  w_warlance: wWarlanceImg.src,
  w_silentbow: wSilentbowImg.src,
  w_sunblade: wSunbladeImg.src,
  w_moonglaive: wMoonglaiveImg.src,
  w_stormcaller: wStormcallerImg.src,
  w_sunderaxe: wSunderaxeImg.src,
  w_nullblade: wNullbladeImg.src,
  w_vitalblade: wVitalbladeImg.src,
  w_voidmirror: wVoidmirrorImg.src,
  w_headhunter: wHeadhunterImg.src,
  w_absorbhammer: wAbsorbhammerImg.src,
  w_critstorm: wCritstormImg.src,
  w_yinyang: wYinyangImg.src,
  w_markerbow: wMarkerbowImg.src,
  w_allywand: wAllywandImg.src,
  w_godreaver: wGodreaverImg.src,
  w_chaosrend: wChaosrendImg.src,
  w_crescentblade: wCrescentbladeImg.src,
  w_abyssal: wAbyssalImg.src,
  w_voidabsorber: wVoidabsorberImg.src,
  a_clothrobe: aClothrobeImg.src,
  a_leather: aLeatherImg.src,
  a_studded: aStuddedImg.src,
  a_apprenticerobe: aApprenticerobeImg.src,
  a_huntervest: aHuntervestImg.src,
  a_chain: aChainImg.src,
  a_silkrobe: aSilkrobeImg.src,
  a_brigandine: aBrigandineImg.src,
  a_thornmail: aThornmailImg.src,
  a_plate: aPlateImg.src,
  a_arcanevest: aArcanevestImg.src,
  a_phoenixmail: aPhoenixmailImg.src,
  a_obsidianplate: aObsidianplateImg.src,
  a_dragonscale: aDragonscaleImg.src,
  a_eternalbastion: aEternalbastionImg.src,
  a_thornedaegis: aThornedaegisImg.src,
  a_ironfortress: aIronfortressImg.src,
  a_voidplate: aVoidplateImg.src,
  a_dawnward: aDawnwardImg.src,
  a_mirrorplate: aMirrorplateImg.src,
  a_soulshield: aSoulshieldImg.src,
  a_vengeful: aVengefulImg.src,
  a_chronoplate: aChronoplateImg.src,
  a_celestial: aCelestialImg.src,
  a_phantom_wrap: aPhantomWrapImg.src,
  a_soulweave: aSoulweaveImg.src,
  a_prismatic: aPrismaticImg.src,
  a_ironwrath: aIronwrathImg.src,
  a_lifeanchor: aLifeanchorImg.src,
  a_fortress: aFortressImg.src,
  a_soulbond: aSoulbondImg.src,
  t_amulet: tAmuletImg.src,
  t_copperring: tCopperringImg.src,
  t_ironpendant: tIronpendantImg.src,
  t_silverearring: tSilverearringImg.src,
  a_nullplate: aNullplateImg.src,
  t_runicstone: tRunicstoneImg.src,
  t_focusring: tFocusringImg.src,
  t_bloodband: tBloodbandImg.src,
  t_swiftband: tSwiftbandImg.src,
  t_warpendant: tWarpendantImg.src,
  t_swiftcloak: tSwiftcloakImg.src,
  t_manaprism: tManaprismImg.src,
  t_bloodgem: tBloodgemImg.src,
  t_guardianbrooch: tGuardianbroochImg.src,
  t_phoenixfeather: tPhoenixfeatherImg.src,
  t_dragoneye: tDragoneyeImg.src,
  t_stormcrown: tStormcrownImg.src,
  t_windmark: tWindmarkImg.src,
  t_voidcrown: tVoidcrownImg.src,
  t_souljewel: tSouljewelImg.src,
  t_dualcore: tDualcoreImg.src,
  t_eyeofcosmos: tEyeofcosmosImg.src,
  t_slayer_seal: tSlayerSealImg.src,
  t_void_prism: tVoidPrismImg.src,
  t_ghost_trophy: tGhostTrophyImg.src,
  t_mirror_amulet: tMirrorAmuletImg.src,
  t_pantheon_mark: tPantheonMarkImg.src,
  t_reversal_mirror: tReversalMirrorImg.src,
  t_temporal_gem: tTemporalGemImg.src,
  t_aether_core: tAetherCoreImg.src,
  t_supremacy_crown: tSupremacyCrownImg.src,
  t_void_eye: tVoidEyeImg.src,
  t_autoult_t: tAutoultTImg.src,
  t_autoult_d: tAutoultDImg.src,
  t_autoult_p: tAutoultPImg.src,
  t_phoenix_t: tPhoenixTImg.src,
  t_phoenix_d: tPhoenixDImg.src,
  t_phoenix_p: tPhoenixPImg.src,
  w_paradoxstaff: wParadoxstaffImg.src,
  w_starforge: wStarforgeImg.src,
  w_reflectionstaff: wReflectionstaffImg.src,
  w_godslayer: wGodslayerImg.src,
  w_souldrain: wSouldrainImg.src,
  w_chainlightning: wChainlightningImg.src,
  w_echoblade: wEchobladeImg.src,
  w_judgment: wJudgmentImg.src,
  w_realityfracture: wRealityfractureImg.src,
  w_twinsoul: wTwinsoulImg.src,
  w_worldender: wWorldenderImg.src,
  w_omega: wOmegaImg.src,
  w_frenzyblade: wFrenzybladeImg.src,
  w_deathrune: wDeathruneImg.src,
  w_bloodoath: wBloodoathImg.src,
  w_stormbolt: wStormboltImg.src,
  w_cursedge: wCursedgeImg.src,
  w_souldrain_t: wSouldrainTImg.src,
  w_divinefrenz: wDivinefrenzImg.src,
  w_timewarpblade: wTimewarpbladeImg.src,
  w_echoblade_divine: wEchobladeDivineImg.src,
  w_deathrune_divine: wDeathruneDivineImg.src,
  w_bloodpact_divine: wBloodpactDivineImg.src,
  w_primalfrenzy: wPrimalfrenzyImg.src,
  w_primordialoath: wPrimordialoathImg.src,
  w_primalstorm: wPrimalstormImg.src,
  w_dominionblade: wDominionbladeImg.src,
  w_deathpoint: wDeathpointImg.src,
  w_piercingbow: wPiercingbowImg.src,
  w_soulswap: wSoulswapImg.src,
  w_earthpulse: wEarthpulseImg.src,
  w_galaxystaff: wGalaxystaffImg.src,
  w_painconverter: wPainconverterImg.src,
  w_phantomclone: wPhantomcloneImg.src,
  w_timereverse: wTimereverseImg.src,
  w_delaybow: wDelaybowImg.src,
  w_guardretribute: wGuardretributeImg.src,
  w_symbioblade: wSymbiobladeImg.src,
  w_spelleater: wSpelleaterImg.src,
  w_lastbreath: wLastbreathImg.src,
  w_ultrachain: wUltrachainImg.src,
  w_heartseeker: wHeartseekerImg.src,
  w_loopstaff: wLoopstaffImg.src,
  w_shadowself: wShadowselfImg.src,
}

// ============================================================
// MOBA-Style Item Artwork Engine
// Custom painted MOBA icons when available, SVG fallback otherwise.
// ============================================================

export function resolveItemArtworkSrc(item: Pick<ItemTemplate, "id" | "kind" | "slot">): string {
  if (item.kind === "equip") {
    if (item.slot === "weapon") return "/images/equip_weapon_relic_1796708774977.webp"
    if (item.slot === "armor") return "/images/equip_armor_aegis_1796708774603.webp"
    return "/images/equip_trinket_crown_1796708774628.webp"
  }
  return "/images/equip_potion_elixir_1796708775365.webp"
}

const RARITY_FRAME: Record<Rarity, { border: string; glow: string; corner: string }> = {
  common:       { border: "border-slate-400/50",   glow: "",                                           corner: "#94a3b8" },
  rare:         { border: "border-sky-400/75",     glow: "shadow-[0_0_12px_rgba(56,189,248,0.28)]",    corner: "#38bdf8" },
  epic:         { border: "border-purple-400/85",  glow: "shadow-[0_0_14px_rgba(168,85,247,0.36)]",    corner: "#c084fc" },
  legendary:    { border: "border-amber-400/90",   glow: "shadow-[0_0_18px_rgba(251,191,36,0.44)]",    corner: "#fbbf24" },
  mythic:       { border: "border-rose-400/90",    glow: "shadow-[0_0_20px_rgba(244,63,94,0.48)]",     corner: "#fb7185" },
  celestial:    { border: "border-cyan-300/95",    glow: "shadow-[0_0_22px_rgba(34,211,238,0.52)]",    corner: "#22d3ee" },
  transcendent: { border: "border-fuchsia-300/95", glow: "shadow-[0_0_24px_rgba(217,70,239,0.56)]",    corner: "#e879f9" },
  divine:       { border: "border-yellow-200/95",  glow: "shadow-[0_0_26px_rgba(253,224,71,0.62)]",    corner: "#fef08a" },
  primordial:   { border: "border-rose-300/95",    glow: "shadow-[0_0_28px_rgba(251,113,133,0.68)]",   corner: "#fda4af" },
}

interface Palette {
  bgTop: string
  bgBot: string
  primary: string
  secondary: string
  highlight: string
  aura: string
}

const PALETTES = {
  steel:    { bgTop: "#131f37", bgBot: "#080e1c", primary: "#94a3b8", secondary: "#475569", highlight: "#f1f5f9", aura: "#38bdf8" },
  gold:     { bgTop: "#271b08", bgBot: "#0e0a05", primary: "#f59e0b", secondary: "#92400e", highlight: "#fef08a", aura: "#fbbf24" },
  flame:    { bgTop: "#2e1109", bgBot: "#120605", primary: "#f97316", secondary: "#b91c1c", highlight: "#fde047", aura: "#fb923c" },
  frost:    { bgTop: "#0b2439", bgBot: "#06101e", primary: "#38bdf8", secondary: "#0369a1", highlight: "#e0f2fe", aura: "#22d3ee" },
  storm:    { bgTop: "#0f203c", bgBot: "#070c1b", primary: "#38bdf8", secondary: "#1d4ed8", highlight: "#fef08a", aura: "#facc15" },
  venom:    { bgTop: "#0b281c", bgBot: "#05120d", primary: "#22c55e", secondary: "#15803d", highlight: "#bbf7d0", aura: "#4ade80" },
  blood:    { bgTop: "#2d0b15", bgBot: "#110408", primary: "#e11d48", secondary: "#881337", highlight: "#fecdd3", aura: "#fb7185" },
  void:     { bgTop: "#1e0d38", bgBot: "#0b0518", primary: "#a855f7", secondary: "#581c87", highlight: "#f5d0fe", aura: "#c084fc" },
  cosmic:   { bgTop: "#091b3e", bgBot: "#05091a", primary: "#22d3ee", secondary: "#3b82f6", highlight: "#fef08a", aura: "#67e8f9" },
  wood:     { bgTop: "#1f1810", bgBot: "#0d0a06", primary: "#a16207", secondary: "#713f12", highlight: "#fde68a", aura: "#84cc16" },
  bone:     { bgTop: "#1c1c24", bgBot: "#0b0b11", primary: "#e2e8f0", secondary: "#64748b", highlight: "#ffffff", aura: "#a855f7" },
  obsidian: { bgTop: "#151722", bgBot: "#07080e", primary: "#475569", secondary: "#1e293b", highlight: "#cbd5e1", aura: "#f43f5e" },
  emerald:  { bgTop: "#08291e", bgBot: "#04120e", primary: "#10b981", secondary: "#065f46", highlight: "#a7f3d0", aura: "#34d399" },
  divine:   { bgTop: "#2a2007", bgBot: "#110c04", primary: "#fde047", secondary: "#d97706", highlight: "#ffffff", aura: "#fef08a" },
  primal:   { bgTop: "#2c091c", bgBot: "#0e030b", primary: "#fb7185", secondary: "#9d174d", highlight: "#fef08a", aura: "#f43f5e" },
} satisfies Record<string, Palette>

function hashId(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function resolvePalette(item: Pick<ItemTemplate, "id" | "name" | "rarity" | "passive">): Palette {
  const hay = `${item.id} ${item.name}`.toLowerCase()
  if (hay.includes("wood") || hay.includes("gỗ") || hay.includes("wolf") || hay.includes("sói") || hay.includes("da") || hay.includes("săn") || hay.includes("copper") || hay.includes("đồng")) return PALETTES.wood
  if (hay.includes("bone") || hay.includes("xương")) return PALETTES.bone
  if (hay.includes("flame") || hay.includes("hỏa") || hay.includes("sun") || hay.includes("mặt trời") || hay.includes("phoenix") || hay.includes("phượng") || hay.includes("heat") || hay.includes("nhiệt") || hay.includes("rage") || hay.includes("phẫn")) return PALETTES.flame
  if (hay.includes("frost") || hay.includes("băng") || hay.includes("mana") || hay.includes("năng lượng") || hay.includes("aether") || hay.includes("khí")) return PALETTES.frost
  if (hay.includes("storm") || hay.includes("thunder") || hay.includes("sét") || hay.includes("sấm") || hay.includes("bão") || hay.includes("lôi") || hay.includes("chain")) return PALETTES.storm
  if (hay.includes("venom") || hay.includes("poison") || hay.includes("độc") || hay.includes("luck") || hay.includes("may mắn") || hay.includes("regen") || hay.includes("hồi sinh")) return PALETTES.venom
  if (hay.includes("blood") || hay.includes("huyết") || hay.includes("vital") || hay.includes("vampire") || hay.includes("crimson") || hay.includes("slayer") || hay.includes("giết")) return PALETTES.blood
  if (hay.includes("void") || hay.includes("hư vô") || hay.includes("hư không") || hay.includes("shadow") || hay.includes("hắc ảnh") || hay.includes("bóng") || hay.includes("phantom") || hay.includes("ghost") || hay.includes("paradox") || hay.includes("soul") || hay.includes("hồn") || hay.includes("spelleater")) return PALETTES.void
  if (hay.includes("galaxy") || hay.includes("cosmos") || hay.includes("star") || hay.includes("vũ trụ") || hay.includes("thiên hà") || hay.includes("time") || hay.includes("chrono") || hay.includes("thời") || hay.includes("celestial") || hay.includes("thiên quang")) return PALETTES.cosmic
  if (hay.includes("obsidian") || hay.includes("hắc diệu") || hay.includes("null") || hay.includes("death") || hay.includes("tử thần") || hay.includes("tử huyệt") || hay.includes("curs")) return PALETTES.obsidian
  if (hay.includes("omega") || hay.includes("primal") || hay.includes("primordial") || hay.includes("worldender") || hay.includes("nguyên thủy") || hay.includes("tận thế") || hay.includes("genesis")) return PALETTES.primal
  if (hay.includes("divine") || hay.includes("thần thánh") || hay.includes("judgment") || hay.includes("phán xét") || hay.includes("supremacy") || hay.includes("dawn") || hay.includes("bình minh") || hay.includes("god")) return PALETTES.divine
  if (hay.includes("emerald") || hay.includes("minor") || hay.includes("medium") || hay.includes("major") || hay.includes("hồi phục") || hay.includes("earth") || hay.includes("địa")) return PALETTES.emerald
  if (item.rarity === "legendary") return PALETTES.gold
  if (item.rarity === "celestial") return PALETTES.cosmic
  if (item.rarity === "transcendent") return PALETTES.void
  if (item.rarity === "divine") return PALETTES.divine
  if (item.rarity === "primordial") return PALETTES.primal
  return PALETTES.steel
}

type WeaponShape =
  | "shortsword"
  | "katana"
  | "flameblade"
  | "greatsword"
  | "glaive"
  | "abyssblade"
  | "axe"
  | "odachi"
  | "dagger"
  | "twinblade"
  | "claw"
  | "bow"
  | "crossbow"
  | "staff"
  | "wand"
  | "hammer"
  | "lance"
  | "orb_relic"

function resolveWeaponShape(item: Pick<ItemTemplate, "id" | "name">): WeaponShape {
  const id = item.id
  if (id === "w_shortsword" || id === "w_guardsworn") return "shortsword"
  if (id === "w_steelblade" || id === "w_silentedge" || id === "w_echoblade" || id === "w_echoblade_divine" || id === "w_painconverter") return "katana"
  if (id === "w_flameblade" || id === "w_sunblade") return "flameblade"
  if (id === "w_executioner" || id === "w_veteranblade" || id === "w_dominionblade" || id === "w_judgment" || id === "w_heartseeker" || id === "w_symbioblade" || id === "w_lastbreath") return "greatsword"
  if (id === "w_moonglaive" || id === "w_crescentblade") return "glaive"
  if (id === "w_abyssal" || id === "w_godreaver" || id === "w_godslayer" || id === "w_nullblade" || id === "w_vitalblade" || id === "w_cursedge" || id === "w_souldrain" || id === "w_souldrain_t" || id === "w_voidabsorber" || id === "w_warbounty" || id === "w_critstorm") return "abyssblade"
  if (id === "w_bruteaxe" || id === "w_sunderaxe" || id === "w_earthpulse" || id === "w_headhunter" || id === "w_realityfracture" || id === "w_bloodoath" || id === "w_bloodpact_divine" || id === "w_primordialoath") return "axe"
  if (id === "w_frenzyblade" || id === "w_divinefrenz" || id === "w_primalfrenzy" || id === "w_deathrune" || id === "w_deathrune_divine" || id === "w_worldender" || id === "w_omega" || id === "w_timewarpblade" || id === "w_stormbolt" || id === "w_chainlightning" || id === "w_primalstorm" || id === "w_phantomclone") return "odachi"
  if (id === "w_irondagger" || id === "w_mirrordagger" || id === "w_deathpoint" || id === "w_shadowself") return "dagger"
  if (id === "w_twinblade" || id === "w_twinsoul") return "twinblade"
  if (id === "w_venomtooth" || id === "w_dragonfang" || id === "w_chaosrend") return "claw"
  if (id === "w_woodbow" || id === "w_huntbow" || id === "w_markerbow" || id === "w_piercingbow" || id === "w_delaybow") return "bow"
  if (id === "w_resonancebow" || id === "w_silentbow") return "crossbow"
  if (id === "w_appstaff" || id === "w_voidstaff" || id === "w_stormcaller" || id === "w_paradoxstaff" || id === "w_reflectionstaff" || id === "w_shardstaff" || id === "w_shieldchant" || id === "w_heatblast" || id === "w_yinyang" || id === "w_soulswap" || id === "w_galaxystaff" || id === "w_timereverse" || id === "w_spelleater" || id === "w_loopstaff") return "staff"
  if (id === "w_bonewand" || id === "w_arcanewand" || id === "w_channelwand" || id === "w_allywand" || id === "w_ultrachain") return "wand"
  if (id === "w_woodclub" || id === "w_thundermace" || id === "w_runehammer" || id === "w_vitalbreaker" || id === "w_counterfist" || id === "w_absorbhammer" || id === "w_guardretribute") return "hammer"
  if (id === "w_frostlance" || id === "w_warlance") return "lance"
  if (id === "w_soulcapacitor" || id === "w_voidmirror" || id === "w_starforge") return "orb_relic"

  const hay = item.name.toLowerCase()
  if (hay.includes("nỏ")) return "crossbow"
  if (hay.includes("cung")) return "bow"
  if (hay.includes("trượng")) return "staff"
  if (hay.includes("đũa")) return "wand"
  if (hay.includes("rìu")) return "axe"
  if (hay.includes("búa") || hay.includes("chùy")) return "hammer"
  if (hay.includes("giáo")) return "lance"
  if (hay.includes("dao") || hay.includes("chủy")) return "dagger"
  if (hay.includes("móng") || hay.includes("răng")) return "claw"
  if (hay.includes("liềm")) return "glaive"
  return "greatsword"
}

type ArmorShape = "robe" | "leather" | "chain" | "plate" | "fortress"

function resolveArmorShape(item: Pick<ItemTemplate, "id" | "name">): ArmorShape {
  const id = item.id
  if (id === "a_clothrobe" || id === "a_apprenticerobe" || id === "a_silkrobe" || id === "a_arcanevest" || id === "a_celestial" || id === "a_soulweave" || id === "a_phantom_wrap") return "robe"
  if (id === "a_leather" || id === "a_studded" || id === "a_huntervest" || id === "a_brigandine") return "leather"
  if (id === "a_chain" || id === "a_thornmail" || id === "a_thornedaegis") return "chain"
  if (id === "a_eternalbastion" || id === "a_ironfortress" || id === "a_dawnward" || id === "a_mirrorplate" || id === "a_soulshield" || id === "a_prismatic" || id === "a_fortress") return "fortress"
  return "plate"
}

type TrinketShape = "ring" | "earring" | "pendant" | "crown" | "eye" | "feather" | "prism"

function resolveTrinketShape(item: Pick<ItemTemplate, "id" | "name">): TrinketShape {
  const id = item.id
  if (id === "t_copperring" || id === "t_focusring" || id === "t_bloodband" || id === "t_swiftband" || id === "t_autoult_t") return "ring"
  if (id === "t_silverearring" || id === "t_swiftcloak") return "earring"
  if (id === "t_stormcrown" || id === "t_voidcrown" || id === "t_supremacy_crown" || id === "t_autoult_d") return "crown"
  if (id === "t_dragoneye" || id === "t_eyeofcosmos" || id === "t_void_eye") return "eye"
  if (id === "t_phoenixfeather" || id === "t_phoenix_t" || id === "t_phoenix_d" || id === "t_phoenix_p") return "feather"
  if (id === "t_manaprism" || id === "t_void_prism" || id === "t_runicstone" || id === "t_bloodgem" || id === "t_souljewel" || id === "t_dualcore" || id === "t_mirror_amulet" || id === "t_reversal_mirror" || id === "t_temporal_gem" || id === "t_aether_core" || id === "t_autoult_p" || id === "t_ghost_trophy") return "prism"
  return "pendant"
}

function renderWeaponSvg(shape: WeaponShape, itemId: string, gid: string) {
  const blade = `url(#${gid}-blade)`
  const metal = `url(#${gid}-metal)`
  const glow = `url(#${gid}-glow)`

  switch (shape) {
    case "shortsword":
      return (
        <g transform="rotate(-45 32 32)">
          <path d="M32 6 L37 16 L36 41 L28 41 L27 16 Z" fill={blade} stroke="#ffffff55" strokeWidth="1" />
          <line x1="32" y1="12" x2="32" y2="39" stroke="#0f172a99" strokeWidth="1.4" />
          <path d="M21 41 L43 41 L41 45 L23 45 Z" fill={metal} />
          <rect x="29.5" y="45" width="5" height="9" rx="1" fill="#78350f" />
          <circle cx="32" cy="56" r="3" fill={metal} />
        </g>
      )
    case "katana":
      return (
        <g transform="rotate(-42 32 32)">
          <path d="M33 5 Q39 22 36 42 L31 42 Q33 22 29 10 Z" fill={blade} stroke="#ffffff66" strokeWidth="0.9" />
          <ellipse cx="33.5" cy="42.5" rx="6.5" ry="2" fill={metal} />
          <rect x="31.5" y="44.5" width="4" height="12" rx="1" fill="#1e293b" stroke={metal} strokeWidth="0.8" />
          <circle cx="33.5" cy="57" r="2.2" fill={glow} />
        </g>
      )
    case "flameblade":
      return (
        <g transform="rotate(-42 32 32)">
          <path d="M32 4 C38 12, 27 18, 37 26 C40 31, 29 36, 35 42 L29 42 C25 34, 34 29, 27 22 C24 16, 33 10, 32 4 Z" fill={glow} stroke="#fef08a" strokeWidth="1" />
          <path d="M20 41 L44 41 L39 46 L25 46 Z" fill={metal} />
          <circle cx="32" cy="43.5" r="2.6" fill="#fef08a" />
          <rect x="30" y="46" width="4" height="9" rx="1" fill="#7c2d12" />
          <polygon points="32,59 29,55 35,55" fill={metal} />
        </g>
      )
    case "greatsword":
      return (
        <g transform="rotate(-43 32 32)">
          <path d="M32 5 L39 14 L38 41 L26 41 L25 14 Z" fill={blade} stroke="#ffffff66" strokeWidth="1" />
          <path d="M32 10 L32 39" stroke="#ffffffaa" strokeWidth="1.5" />
          <path d="M18 39 L24 44 L40 44 L46 39 L40 41 L24 41 Z" fill={metal} />
          <circle cx="32" cy="42.5" r="3.2" fill={glow} stroke="#ffffff99" strokeWidth="0.8" />
          <rect x="29.5" y="44" width="5" height="10" rx="1" fill="#1e293b" />
          <polygon points="32,59 28,54 36,54" fill={metal} />
        </g>
      )
    case "glaive":
      return (
        <g>
          <line x1="14" y1="52" x2="45" y2="21" stroke={metal} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M26 10 C42 6, 56 18, 52 38 C47 26, 38 19, 26 10 Z" fill={blade} stroke="#ffffff88" strokeWidth="1" />
          <circle cx="44" cy="22" r="3.8" fill={glow} />
          <circle cx="14" cy="52" r="2.5" fill={metal} />
        </g>
      )
    case "abyssblade":
      return (
        <g transform="rotate(-44 32 32)">
          <path d="M32 4 L40 15 L36 22 L39 30 L35 41 L29 41 L25 30 L28 22 L24 15 Z" fill={blade} stroke="#ffffff55" strokeWidth="1" />
          <path d="M19 38 L27 44 L37 44 L45 38 L38 40 L26 40 Z" fill={metal} />
          <ellipse cx="32" cy="39" rx="3.4" ry="4.6" fill={glow} stroke="#ffffffaa" strokeWidth="0.9" />
          <rect x="29.8" y="44" width="4.4" height="10" fill="#0f172a" />
          <polygon points="32,59 27,54 37,54" fill={glow} />
        </g>
      )
    case "axe":
      return (
        <g transform="rotate(-38 32 32)">
          <rect x="30" y="9" width="4.2" height="47" rx="1.5" fill="#78350f" stroke={metal} strokeWidth="0.8" />
          <path d="M34 15 C45 10, 52 19, 50 30 C44 28, 38 27, 34 25 Z" fill={blade} stroke="#ffffff77" strokeWidth="1" />
          {itemId !== "w_bruteaxe" && (
            <path d="M30 15 C19 10, 12 19, 14 30 C20 28, 26 27, 30 25 Z" fill={blade} stroke="#ffffff77" strokeWidth="1" />
          )}
          <circle cx="32" cy="20" r="3.5" fill={glow} />
        </g>
      )
    case "odachi":
      return (
        <g transform="rotate(-45 32 32)">
          <circle cx="32" cy="28" r="18" fill="none" stroke={glow} strokeWidth="1.2" strokeDasharray="4 3" opacity="0.7" />
          <path d="M32 3 L37 15 L36 42 L28 42 L27 15 Z" fill={blade} stroke="#ffffff88" strokeWidth="1" />
          <path d="M32 8 L32 38" stroke={glow} strokeWidth="2" />
          <path d="M20 42 L44 42 L41 46 L23 46 Z" fill={metal} />
          <rect x="30" y="46" width="4" height="11" rx="1" fill="#0f172a" />
          <circle cx="32" cy="58" r="2.6" fill={glow} />
        </g>
      )
    case "dagger":
      return (
        <g transform="rotate(-45 32 32)">
          <path d="M32 10 L37 22 L34.5 39 L29.5 39 L27 22 Z" fill={blade} stroke="#ffffff88" strokeWidth="1" />
          <path d="M23 39 L41 39 L38 42.5 L26 42.5 Z" fill={metal} />
          <rect x="30.2" y="42.5" width="3.6" height="9" rx="1" fill="#1e293b" />
          <circle cx="32" cy="53" r="2.3" fill={glow} />
        </g>
      )
    case "twinblade":
      return (
        <g>
          <g transform="rotate(-32 32 32)">
            <path d="M32 8 L36 22 L34 44 L30 44 L28 22 Z" fill={blade} stroke="#ffffff77" strokeWidth="0.9" />
            <rect x="26" y="43" width="12" height="3" rx="1" fill={metal} />
            <rect x="30.5" y="46" width="3" height="8" fill="#1e293b" />
          </g>
          <g transform="rotate(32 32 32)">
            <path d="M32 8 L36 22 L34 44 L30 44 L28 22 Z" fill={glow} stroke="#ffffff77" strokeWidth="0.9" />
            <rect x="26" y="43" width="12" height="3" rx="1" fill={metal} />
            <rect x="30.5" y="46" width="3" height="8" fill="#1e293b" />
          </g>
        </g>
      )
    case "claw":
      return (
        <g>
          <path d="M16 46 C18 28, 28 16, 44 10 C35 20, 29 32, 24 46 Z" fill={blade} stroke="#ffffff77" strokeWidth="0.9" />
          <path d="M26 50 C28 33, 37 21, 52 17 C43 26, 37 37, 33 50 Z" fill={glow} stroke="#ffffff77" strokeWidth="0.9" />
          <path d="M37 52 C39 39, 46 30, 56 27 C49 35, 45 43, 42 52 Z" fill={blade} stroke="#ffffff77" strokeWidth="0.9" />
          <path d="M13 46 L45 50 L42 56 L15 52 Z" fill={metal} />
        </g>
      )
    case "bow":
      return (
        <g>
          <path d="M19 10 C43 13, 52 26, 52 32 C52 38, 43 51, 19 54" fill="none" stroke={metal} strokeWidth="4" strokeLinecap="round" />
          <path d="M19 10 C38 15, 47 26, 47 32 C47 38, 38 49, 19 54" fill="none" stroke={glow} strokeWidth="1.5" opacity="0.85" />
          <line x1="19" y1="11" x2="19" y2="53" stroke="#e2e8f0" strokeWidth="1.2" />
          <line x1="13" y1="32" x2="54" y2="32" stroke="#f8fafc" strokeWidth="2" />
          <polygon points="58,32 49,27 51,32 49,37" fill={glow} />
        </g>
      )
    case "crossbow":
      return (
        <g transform="rotate(-25 32 32)">
          <rect x="30" y="14" width="4.5" height="36" rx="1.5" fill={metal} />
          <path d="M12 22 C22 14, 42 14, 52 22" fill="none" stroke={blade} strokeWidth="3.8" strokeLinecap="round" />
          <line x1="13" y1="22" x2="32" y2="38" stroke="#e2e8f0" strokeWidth="1.1" />
          <line x1="51" y1="22" x2="32" y2="38" stroke="#e2e8f0" strokeWidth="1.1" />
          <line x1="32" y1="8" x2="32" y2="38" stroke={glow} strokeWidth="2.2" />
          <polygon points="32,5 28,13 36,13" fill={glow} />
        </g>
      )
    case "staff":
      return (
        <g transform="rotate(-35 32 32)">
          <rect x="30" y="22" width="4" height="34" rx="1.5" fill={metal} />
          {itemId === "w_yinyang" ? (
            <>
              <circle cx="32" cy="15" r="9" fill="#0f172a" stroke={metal} strokeWidth="2" />
              <path d="M32 6 A9 9 0 0 1 32 24 A4.5 4.5 0 0 1 32 15 A4.5 4.5 0 0 0 32 6 Z" fill="#f8fafc" />
              <circle cx="32" cy="10.5" r="1.5" fill="#0f172a" />
              <circle cx="32" cy="19.5" r="1.5" fill="#f8fafc" />
            </>
          ) : itemId === "w_timereverse" || itemId === "w_loopstaff" ? (
            <>
              <circle cx="32" cy="15" r="9.5" fill="none" stroke={glow} strokeWidth="2" />
              <polygon points="27,9 37,9 32,15 37,21 27,21 32,15" fill={blade} />
            </>
          ) : (
            <>
              <path d="M22 18 C22 8, 42 8, 42 18" fill="none" stroke={metal} strokeWidth="2.6" strokeLinecap="round" />
              <circle cx="32" cy="15" r="6" fill={glow} stroke="#ffffffaa" strokeWidth="1" />
              <circle cx="30" cy="13" r="1.8" fill="#ffffff" opacity="0.85" />
            </>
          )}
        </g>
      )
    case "wand":
      return (
        <g transform="rotate(-40 32 32)">
          <rect x="30" y="20" width="4" height="34" rx="2" fill={metal} />
          <polygon points="32,5 35,12 42,15 35,18 32,25 29,18 22,15 29,12" fill={glow} stroke="#ffffff99" strokeWidth="0.9" />
        </g>
      )
    case "hammer":
      return (
        <g transform="rotate(-38 32 32)">
          <rect x="29.5" y="22" width="5" height="33" rx="1.5" fill="#78350f" stroke={metal} strokeWidth="0.8" />
          <rect x="15" y="10" width="34" height="15" rx="3" fill={blade} stroke="#ffffff66" strokeWidth="1" />
          <rect x="26" y="8" width="12" height="19" rx="2" fill={metal} />
          <circle cx="32" cy="17.5" r="3.8" fill={glow} />
        </g>
      )
    case "lance":
      return (
        <g transform="rotate(-42 32 32)">
          <rect x="30.2" y="24" width="3.6" height="33" rx="1" fill={metal} />
          <path d="M32 4 L39 22 L32 27 L25 22 Z" fill={blade} stroke="#ffffff99" strokeWidth="1" />
          <path d="M23 24 L32 20 L41 24" fill="none" stroke={glow} strokeWidth="2" />
        </g>
      )
    case "orb_relic":
      return (
        <g>
          <polygon points="32,7 51,21 51,43 32,57 13,43 13,21" fill="none" stroke={metal} strokeWidth="2.5" />
          <polygon points="32,13 46,24 46,40 32,51 18,40 18,24" fill={blade} opacity="0.45" />
          <circle cx="32" cy="32" r="10" fill={glow} stroke="#ffffffaa" strokeWidth="1.2" />
          <ellipse cx="32" cy="32" rx="18" ry="6" fill="none" stroke="#ffffffaa" strokeWidth="1.2" transform="rotate(-25 32 32)" />
        </g>
      )
  }
}

function renderArmorSvg(shape: ArmorShape, itemId: string, gid: string) {
  const plate = `url(#${gid}-blade)`
  const trim = `url(#${gid}-metal)`
  const core = `url(#${gid}-glow)`

  switch (shape) {
    case "robe":
      return (
        <g>
          <path d="M24 11 C24 6, 40 6, 40 11 L43 18 L54 27 L49 54 L15 54 L10 27 L21 18 Z" fill={plate} stroke={trim} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M26 18 L32 34 L38 18" fill="none" stroke={core} strokeWidth="2" />
          <rect x="20" y="37" width="24" height="4" rx="1" fill={trim} />
          <circle cx="32" cy="25" r="3.2" fill={core} />
        </g>
      )
    case "leather":
      return (
        <g>
          <path d="M18 13 L25 13 L32 20 L39 13 L46 13 L51 25 L46 53 L18 53 L13 25 Z" fill={plate} stroke={trim} strokeWidth="1.8" strokeLinejoin="round" />
          <line x1="21" y1="14" x2="43" y2="48" stroke={trim} strokeWidth="3.5" />
          <circle cx="32" cy="31" r="3.5" fill={core} />
          <rect x="19" y="42" width="26" height="4" fill={trim} />
        </g>
      )
    case "chain":
      return (
        <g>
          <path d="M16 14 L25 12 L32 19 L39 12 L48 14 L54 27 L47 54 L17 54 L10 27 Z" fill={plate} stroke={trim} strokeWidth="1.8" />
          <polygon points="10,20 17,15 15,24" fill={core} />
          <polygon points="54,20 47,15 49,24" fill={core} />
          <polygon points="11,35 16,32 16,39" fill={core} />
          <polygon points="53,35 48,32 48,39" fill={core} />
          <path d="M22 25 H42 M20 33 H44 M22 41 H42" stroke="#ffffff55" strokeWidth="1.4" strokeDasharray="3 3" />
        </g>
      )
    case "fortress":
      return (
        <g>
          <path d="M14 13 L32 7 L50 13 L48 36 C46 47, 38 54, 32 57 C26 54, 18 47, 16 36 Z" fill={plate} stroke={trim} strokeWidth="2.4" />
          <path d="M20 17 L32 12 L44 17 L42 35 C40 43, 35 49, 32 51 C29 49, 24 43, 22 35 Z" fill="none" stroke={core} strokeWidth="1.5" />
          <polygon points="32,20 38,31 32,42 26,31" fill={core} stroke="#ffffff99" strokeWidth="1" />
        </g>
      )
    case "plate":
    default:
      return (
        <g>
          <path d="M10 19 C14 11, 22 10, 26 14 L32 20 L38 14 C42 10, 50 11, 54 19 L50 30 L45 28 L44 53 L20 53 L19 28 L14 30 Z" fill={plate} stroke={trim} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M24 26 L32 33 L40 26 L38 45 L26 45 Z" fill="none" stroke={trim} strokeWidth="1.4" />
          <circle cx="32" cy="31" r="4" fill={core} stroke="#ffffffaa" strokeWidth="0.9" />
          {itemId === "a_chronoplate" && <circle cx="32" cy="31" r="8" fill="none" stroke={core} strokeWidth="1" strokeDasharray="2 2" />}
        </g>
      )
  }
}

function renderTrinketSvg(shape: TrinketShape, itemId: string, gid: string) {
  const body = `url(#${gid}-blade)`
  const rim = `url(#${gid}-metal)`
  const gem = `url(#${gid}-glow)`

  switch (shape) {
    case "ring":
      return (
        <g>
          <circle cx="32" cy="35" r="15" fill="none" stroke={rim} strokeWidth="5.5" />
          <circle cx="32" cy="35" r="15" fill="none" stroke="#ffffff55" strokeWidth="1.2" />
          <polygon points="32,11 40,18 32,25 24,18" fill={gem} stroke="#ffffffcc" strokeWidth="1" />
        </g>
      )
    case "earring":
      return (
        <g>
          <path d="M26 16 C26 10, 38 10, 38 16" fill="none" stroke={rim} strokeWidth="2.5" strokeLinecap="round" />
          <polygon points="32,18 42,32 32,52 22,32" fill={gem} stroke={rim} strokeWidth="1.8" />
          <polygon points="32,23 37,32 32,44 27,32" fill="#ffffff55" />
        </g>
      )
    case "crown":
      return (
        <g>
          <path d="M12 44 L10 21 L22 30 L32 13 L42 30 L54 21 L52 44 Z" fill={body} stroke={rim} strokeWidth="2" strokeLinejoin="round" />
          <rect x="12" y="43" width="40" height="6" rx="2" fill={rim} />
          <circle cx="32" cy="27" r="4" fill={gem} stroke="#ffffffbb" strokeWidth="0.9" />
          <circle cx="20" cy="35" r="2.5" fill={gem} />
          <circle cx="44" cy="35" r="2.5" fill={gem} />
        </g>
      )
    case "eye":
      return (
        <g>
          <path d="M8 32 C18 15, 46 15, 56 32 C46 49, 18 49, 8 32 Z" fill={body} stroke={rim} strokeWidth="2.2" />
          <circle cx="32" cy="32" r="10" fill={gem} />
          <ellipse cx="32" cy="32" rx="3" ry="8.5" fill="#090d16" />
          <circle cx="29" cy="28" r="2" fill="#ffffffcc" />
        </g>
      )
    case "feather":
      return (
        <g transform="rotate(28 32 32)">
          <path d="M32 7 C43 16, 44 35, 32 52 C20 35, 21 16, 32 7 Z" fill={gem} stroke="#ffffff88" strokeWidth="1" />
          <line x1="32" y1="8" x2="32" y2="57" stroke="#fef08a" strokeWidth="2" strokeLinecap="round" />
          <path d="M23 25 L32 30 L41 25 M24 35 L32 40 L40 35" fill="none" stroke="#ffffff66" strokeWidth="1" />
        </g>
      )
    case "prism":
      return (
        <g>
          {itemId === "t_dualcore" ? (
            <>
              <circle cx="25" cy="32" r="12" fill={body} stroke="#ffffff88" strokeWidth="1.2" opacity="0.9" />
              <circle cx="39" cy="32" r="12" fill={gem} stroke="#ffffff88" strokeWidth="1.2" opacity="0.9" />
            </>
          ) : (
            <>
              <polygon points="32,8 50,24 44,50 20,50 14,24" fill={gem} stroke={rim} strokeWidth="2" />
              <polygon points="32,8 41,28 32,50 23,28" fill="#ffffff33" />
              <line x1="14" y1="24" x2="50" y2="24" stroke="#ffffff66" strokeWidth="1.2" />
            </>
          )}
        </g>
      )
    case "pendant":
    default:
      return (
        <g>
          <path d="M18 10 C18 24, 46 24, 46 10" fill="none" stroke={rim} strokeWidth="2" strokeDasharray="3 2" />
          <circle cx="32" cy="36" r="15" fill={body} stroke={rim} strokeWidth="2.4" />
          <polygon points="32,25 40,36 32,47 24,36" fill={gem} stroke="#ffffffaa" strokeWidth="1" />
        </g>
      )
  }
}

function renderPotionOrArtifactSvg(item: Pick<ItemTemplate, "id" | "kind" | "name">, gid: string) {
  const liquid = `url(#${gid}-glow)`
  const trim = `url(#${gid}-metal)`
  const id = item.id

  if (item.kind === "artifact") {
    if (id === "art_coin") {
      return (
        <g>
          <circle cx="32" cy="32" r="20" fill={trim} stroke="#fef08a" strokeWidth="2.2" />
          <circle cx="32" cy="32" r="14" fill="none" stroke="#78350f" strokeWidth="1.5" strokeDasharray="3 2" />
          <polygon points="32,20 35,28 43,28 37,33 39,41 32,36 25,41 27,33 21,28 29,28" fill="#fef08a" />
        </g>
      )
    }
    if (id === "art_scroll") {
      return (
        <g transform="rotate(-18 32 32)">
          <rect x="14" y="14" width="36" height="36" rx="4" fill="#fef3c7" stroke="#92400e" strokeWidth="2" />
          <rect x="10" y="12" width="44" height="6" rx="3" fill={trim} />
          <rect x="10" y="46" width="44" height="6" rx="3" fill={trim} />
          <circle cx="32" cy="32" r="7" fill={liquid} stroke="#92400e" strokeWidth="1.2" />
        </g>
      )
    }
    if (id === "art_cosmicegg") {
      return (
        <g>
          <ellipse cx="32" cy="33" rx="15" ry="20" fill={liquid} stroke="#ffffff88" strokeWidth="1.5" />
          <ellipse cx="32" cy="33" rx="23" ry="7" fill="none" stroke="#fef08a" strokeWidth="1.8" transform="rotate(-24 32 33)" />
        </g>
      )
    }
    if (id === "art_timecrystal") {
      return (
        <g>
          <rect x="18" y="10" width="28" height="4" rx="1.5" fill={trim} />
          <rect x="18" y="50" width="28" height="4" rx="1.5" fill={trim} />
          <polygon points="21,14 43,14 33,32 43,50 21,50 31,32" fill={liquid} stroke="#ffffff99" strokeWidth="1.2" />
        </g>
      )
    }
    if (id === "art_soulflame") {
      return (
        <g>
          <path d="M32 7 C43 20, 49 30, 46 43 C43 52, 21 52, 18 43 C15 30, 23 20, 32 7 Z" fill={liquid} stroke="#fef08a" strokeWidth="1.3" />
          <path d="M32 22 C37 30, 39 38, 32 46 C25 38, 27 30, 32 22 Z" fill="#ffffffbb" />
        </g>
      )
    }
    if (id === "art_genesis") {
      return (
        <g>
          <circle cx="32" cy="32" r="19" fill="none" stroke="#fef08a" strokeWidth="1.5" strokeDasharray="3 3" />
          <path d="M32 13 C42 22, 43 40, 32 51 C21 40, 22 22, 32 13 Z" fill={liquid} stroke="#ffffffbb" strokeWidth="1.3" />
          <circle cx="32" cy="32" r="5" fill="#ffffff" />
        </g>
      )
    }
    // art_shard / art_relic / art_godshard
    return (
      <g>
        <polygon points="32,8 46,24 41,52 23,52 18,24" fill={liquid} stroke="#ffffffaa" strokeWidth="1.4" />
        <polygon points="32,8 38,26 32,52 26,26" fill="#ffffff44" />
      </g>
    )
  }

  // Potions
  if (id.startsWith("p_luck")) {
    return (
      <g>
        <rect x="26" y="10" width="12" height="6" rx="2" fill={trim} />
        <path d="M26 16 L38 16 L47 33 C50 43, 44 54, 32 54 C20 54, 14 43, 17 33 Z" fill={liquid} stroke="#ffffff88" strokeWidth="1.5" />
        <circle cx="28" cy="34" r="4.5" fill="#dcfce7" />
        <circle cx="36" cy="34" r="4.5" fill="#dcfce7" />
        <circle cx="28" cy="41" r="4.5" fill="#dcfce7" />
        <circle cx="36" cy="41" r="4.5" fill="#dcfce7" />
        <line x1="32" y1="42" x2="32" y2="50" stroke="#dcfce7" strokeWidth="2" />
      </g>
    )
  }

  // Standard, Mana, Buff, Immortal / Godblood vials
  const isTall = id.includes("mana") || id === "p_rage" || id === "p_haste" || id === "p_iron"
  return isTall ? (
    <g>
      <rect x="27" y="9" width="10" height="5" rx="1.5" fill="#a16207" />
      <path d="M26 14 H38 L42 24 V50 C42 53, 38 55, 32 55 C26 55, 22 53, 22 50 V24 Z" fill="#0f172a99" stroke="#ffffff88" strokeWidth="1.5" />
      <path d="M23.5 31 H40.5 V49.5 C40.5 52, 37 53.5, 32 53.5 C27 53.5, 23.5 52, 23.5 49.5 Z" fill={liquid} />
      <circle cx="29" cy="41" r="2" fill="#ffffffaa" />
      <circle cx="35" cy="36" r="1.5" fill="#ffffff88" />
    </g>
  ) : (
    <g>
      <rect x="26" y="10" width="12" height="5" rx="1.5" fill="#a16207" />
      <path d="M27 15 H37 L38 22 L47 32 C50 43, 44 54, 32 54 C20 54, 14 43, 17 32 L26 22 Z" fill="#0f172a99" stroke="#ffffff99" strokeWidth="1.5" />
      <path d="M18 35 H46 C48 44, 43 52.5, 32 52.5 C21 52.5, 16 44, 18 35 Z" fill={liquid} />
      <circle cx="27" cy="42" r="2.3" fill="#ffffffaa" />
      <circle cx="36" cy="45" r="1.6" fill="#ffffff88" />
    </g>
  )
}

function renderPassiveBadgeOverlay(passive?: ItemPassive) {
  if (!passive) return null
  switch (passive.kind) {
    case "chainLightning":
    case "stormStrike":
      return <path d="M48 8 L42 18 L47 18 L41 28" fill="none" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    case "mirrorShield":
      return <polygon points="50,10 55,15 50,20 45,15" fill="none" stroke="#67e8f9" strokeWidth="1.6" />
    case "autoUlt":
    case "timeWarp":
      return <circle cx="50" cy="14" r="5" fill="none" stroke="#e879f9" strokeWidth="1.5" strokeDasharray="2 1.5" />
    case "phoenixCore":
    case "regen":
      return <path d="M46 17 C46 12, 54 12, 54 17 C54 20, 50 22, 50 22 C50 22, 46 20, 46 17 Z" fill="#fb923c" />
    case "bloodPact":
    case "execute":
    case "deathMark":
      return <path d="M50 9 C53 14, 54 18, 50 20 C46 18, 47 14, 50 9 Z" fill="#f43f5e" />
    default:
      return null
  }
}

export function ItemArtwork({
  item,
  size = "md",
  showHolo = true,
  className,
}: {
  item: Pick<ItemTemplate, "id" | "name" | "kind" | "slot" | "rarity" | "potion" | "passive">
  size?: "xs" | "sm" | "md" | "lg"
  showHolo?: boolean
  className?: string
}) {
  const rawUid = useId()
  const gid = rawUid.replace(/:/g, "_")
  const palette = resolvePalette(item)
  const frame = RARITY_FRAME[item.rarity] ?? RARITY_FRAME.common
  const isHighTier = ["epic", "legendary", "mythic", "celestial", "transcendent", "divine", "primordial"].includes(item.rarity)
  const h = hashId(item.id)
  const bgAngle = h % 360
  const starX = 12 + (h % 40)
  const starY = 10 + ((h >> 4) % 42)

  const sizeCls =
    size === "xs"
      ? "size-9 rounded-lg"
      : size === "sm"
      ? "size-12 rounded-xl"
      : size === "lg"
      ? "size-20 rounded-2xl"
      : "size-14 rounded-xl"

  const customArtSrc = ITEM_CUSTOM_ART[item.id]

  return (
    <div
      className={cn(
        "relative shrink-0 overflow-hidden border-2 bg-[#151824] select-none group",
        sizeCls,
        frame.border,
        frame.glow,
        className,
      )}
    >
      {customArtSrc ? (
        <>
          <img
            src={customArtSrc}
            alt={item.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
          />
          <svg
            viewBox="0 0 64 64"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full"
          >
            {size !== "xs" && renderPassiveBadgeOverlay(item.passive)}
            <path d="M3 10 V3 H10 M54 3 H61 V10 M61 54 V61 H54 M10 61 H3 V54" fill="none" stroke={frame.corner} strokeWidth="1.4" opacity="0.65" />
          </svg>
        </>
      ) : (
        <svg
          viewBox="0 0 64 64"
          aria-label={item.name}
          className="w-full h-full transition-transform duration-300 group-hover:scale-110"
        >
          <defs>
            <radialGradient id={`${gid}-bg`} cx="50%" cy="45%" r="65%">
              <stop offset="0%" stopColor={palette.bgTop} />
              <stop offset="100%" stopColor={palette.bgBot} />
            </radialGradient>
            <linearGradient id={`${gid}-blade`} x1="0%" y1="0%" x2="100%" y2="100%" gradientTransform={`rotate(${bgAngle % 45})`}>
              <stop offset="0%" stopColor={palette.highlight} />
              <stop offset="50%" stopColor={palette.primary} />
              <stop offset="100%" stopColor={palette.secondary} />
            </linearGradient>
            <linearGradient id={`${gid}-metal`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="55%" stopColor="#b45309" />
              <stop offset="100%" stopColor="#451a03" />
            </linearGradient>
            <radialGradient id={`${gid}-glow`} cx="45%" cy="40%" r="60%">
              <stop offset="0%" stopColor={palette.highlight} />
              <stop offset="55%" stopColor={palette.aura} />
              <stop offset="100%" stopColor={palette.secondary} />
            </radialGradient>
          </defs>

          {/* MOBA slot background */}
          <rect width="64" height="64" fill={`url(#${gid}-bg)`} />

          {/* Subtle arcane aura circle unique per item hash */}
          <circle
            cx="32"
            cy="32"
            r={isHighTier ? 23 : 19}
            fill={palette.aura}
            opacity={isHighTier ? "0.14" : "0.08"}
          />
          <circle
            cx="32"
            cy="32"
            r="24"
            fill="none"
            stroke={frame.corner}
            strokeWidth="0.7"
            strokeDasharray={`${3 + (h % 5)} ${3 + ((h >> 3) % 4)}`}
            opacity="0.4"
            transform={`rotate(${bgAngle} 32 32)`}
          />

          {/* Subtle sparkle accent */}
          <circle cx={starX} cy={starY} r="1.2" fill={palette.highlight} opacity="0.55" />

          {/* Main Item Silhouette */}
          {item.kind === "equip" && item.slot === "weapon" &&
            renderWeaponSvg(resolveWeaponShape(item), item.id, gid)}
          {item.kind === "equip" && item.slot === "armor" &&
            renderArmorSvg(resolveArmorShape(item), item.id, gid)}
          {item.kind === "equip" && item.slot === "trinket" &&
            renderTrinketSvg(resolveTrinketShape(item), item.id, gid)}
          {(item.kind === "potion" || item.kind === "artifact") &&
            renderPotionOrArtifactSvg(item, gid)}

          {/* Passive thematic motif corner */}
          {size !== "xs" && renderPassiveBadgeOverlay(item.passive)}

          {/* Corner MOBA filigree brackets */}
          <path d="M3 10 V3 H10 M54 3 H61 V10 M61 54 V61 H54 M10 61 H3 V54" fill="none" stroke={frame.corner} strokeWidth="1.4" opacity="0.65" />
        </svg>
      )}

      {/* Holographic sheen for Epic+ items */}
      {showHolo && isHighTier && (
        <div
          aria-hidden
          className="absolute inset-0 pointer-events-none item-holo-sweep"
        />
      )}
    </div>
  )
}
