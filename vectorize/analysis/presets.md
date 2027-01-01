# engine_project.dll 內嵌參數預設（自 DLL 明文字串提取）

共 10 組、每組 100 個參數。type code 對應關係依 is_anti_aliased 與參數梯度推定：
0/1/2=logo 低/中/高，3/4/5=logo_aa 低/中/高，6/7/8=photo 低/中/高，9=分類/通用。

| 參數 | logo 低 | logo 中 | logo 高 | logo_aa 低 | logo_aa 中 | logo_aa 高 | photo 低 | photo 中 | photo 高 | classify/通用 |
|---|---|---|---|---|---|---|---|---|---|---|
| Shared::is_anti_aliased | 0 | 0 | 0 | 1 | 1 | 1 | 0 | 0 | 0 | 0 |
| Shared::image_type_code | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
| Preprocessor::filter_type | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| Preprocessor::reduce_noise_order | 0 | 0 | 0 | 2 | 1 | 0 | 3 | 2 | 1 | 0 |
| PaletteFinder::cost_per_color | 0.15 | 0.15 | 0.15 | 0.15 | 0.15 | 0.15 | 0.15 | 0.15 | 0.15 | 0.15 |
| PaletteFinder::use_16_hist_bins | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| PaletteFinder::use_26_connected_peaks | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| EdgeImage::edge_weight_scale | 42 | 42 | 42 | 42 | 42 | 42 | 42 | 42 | 42 | 42 |
| EdgeImage::edge_weight_floor | 0.0032 | 0.0032 | 0.0032 | 0.0032 | 0.0032 | 0.0032 | 0.0032 | 0.0032 | 0.0032 | 0.0032 |
| Segmenter::max_iterations | 50 | 50 | 50 | 50 | 50 | 50 | 100 | 75 | 50 | 5 |
| Segmenter::lambda_pre | 0.0001 | 0.0001 | 0.0001 | 0.0001 | 0.0001 | 0.0001 | 0.001 | 0.001 | 0.001 | 1e-005 |
| Segmenter::lambda_initial | 0.0001 | 0.0001 | 0.0001 | 0.0001 | 0.0001 | 0.0001 | 0.001 | 0.001 | 0.001 | 0.0001 |
| Segmenter::lambda_final | 1 | 0.5 | 0.1 | 1 | 0.5 | 0.1 | 10 | 1 | 0.1 | 0.1 |
| Segmenter::min_num_pixels | 4 | 4 | 3 | 0 | 0 | 0 | 2 | 4 | 7 | 0 |
| Segmenter::num_iter_btwn_renum | 1 | 1 | 1 | 5 | 5 | 5 | 1 | 1 | 1 | 1 |
| Segmenter::rise_fraction | 0.4 | 0.4 | 0.4 | 0.4 | 0.4 | 0.4 | 0.4 | 0.4 | 0.4 | 0.4 |
| Segmenter::size_penalty_weight | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Segmenter::size_penalty_power | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| Segmenter::use_over_seg_diag_extr | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| SubPixelSegmenter::lambda_f | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 |
| SubPixelSegmenter::beach_lambda_f | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 |
| SubPixelSegmenter::color_cluster_margin | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 |
| SubPixelSegmenter::use_connected_24_iteration | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| SuperPixelSegmenter::lambda_f | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 |
| SuperPixelSegmenter::use_connected_24_iteration | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| SubPixelSegmentation::self_weight_eps | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 |
| SubPixelSegmentation::self_weight_penalty_low | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 |
| SubPixelSegmentation::self_weight_penalty_high | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| SuperPixels::self_weight_eps | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 |
| SuperPixels::self_weight_penalty_low | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 |
| SuperPixels::self_weight_penalty_high | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| FlowField::affinity_cost_scale | 0.0001 | 0.0001 | 0.0001 | 0.0001 | 0.0001 | 0.0001 | 0.0001 | 0.0001 | 0.0001 | 0.0001 |
| ContourSmoother::measurement_types | 0      0      0 | 0      0      0 | 0      0      0 | 1      1      1 | 1      1      1 | 1      1      1 | 0      0      0 | 0      0      0 | 0      0      0 | 0      0      0 |
| ContourSmoother::optimizer_type | 0      0      0 | 0      0      0 | 0      0      0 | 0      0      0 | 0      0      0 | 0      0      0 | 0      0      0 | 0      0      0 | 0      0      0 | 0      0      0 |
| ContourSmoother::prior_types | 3      3      3 | 3      3      3 | 3      3      3 | 3      3      3 | 3      3      3 | 3      3      3 | 3      3      3 | 3      3      3 | 3      3      3 | 3      3      3 |
| ContourSmoother::prior_strengths | 20     20     20 | 10     10     20 | 10     10     20 | 5      5      5 | 1      1      1 | 0.1   0.02    0.9 | 5      1      1 | 2      1      1 | 1      1      1 | 10     10     10 |
| ContourSmoother::length_penalty_weights | 5    0.5    0.1 | 5    0.5    0.1 | 5    0.5    0.1 | 5    0.5    0.5 | 5    0.5    0.5 | 0.5    0.1   0.01 | 0.5    0.5    0.5 | 0.5    0.5    0.5 | 0.5    0.5    0.5 | 5    0.5    0.5 |
| ContourSmoother::do_puncture_corners | 0      1      0 | 0      1      0 | 0      1      0 | 0      1      0 | 0      1      0 | 0      1      0 | 0      0      0 | 0      0      0 | 0      1      0 | 0      1      0 |
| ContourSmoother::is_enabled | 1      1      1 | 1      1      1 | 1      1      1 | 1      1      1 | 1      1      1 | 1      1      1 | 1      0      0 | 1      0      0 | 1      0      0 | 1      1      1 |
| ContourSmoother::length_barrier_weight | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 |
| ContourSmoother::air_pressure_weight | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 |
| ContourSmoother::perturbation_range | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.1 | 0.01 | 0.01 | 0.01 | 0.01 |
| ContourSmoother::puncture_flatness_thresh | 0.2 | 0.2 | 0.2 | 0.4 | 0.4 | 0.4 | 0.2 | 0.2 | 0.2 | 0.2 |
| ContourSmoother::puncture_corner_thresh | 1.2 | 1.2 | 1.2 | 1 | 1 | 0.5 | 1.2 | 1.2 | 1.2 | 1.2 |
| ContourSmoother::anti_inv_pot_meas_scale | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 |
| ContourSmoother::anti_inv_pot_prior_scale | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 |
| ContourSmoother::phase_0.cg_line_search_type | 0 | 0 | 0 | 5 | 5 | 5 | 0 | 0 | 0 | 0 |
| ContourSmoother::phase_0.cg_iter_for_restart | 10 | 10 | 10 | 5 | 5 | 5 | 5 | 5 | 5 | 5 |
| ContourSmoother::phase_0.cg_min_iter | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 |
| ContourSmoother::phase_0.cg_max_iter | 30 | 30 | 30 | 30 | 30 | 30 | 200 | 200 | 200 | 30 |
| ContourSmoother::phase_0.cg_knock_out_count_down | 10 | 10 | 10 | 10 | 10 | 10 | 5 | 5 | 5 | 10 |
| ContourSmoother::phase_0.cg_use_eps_from_step | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| ContourSmoother::phase_0.cg_quad_line_srch_max_iter | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| ContourSmoother::phase_0.cg_min_eps | 1e-006 | 1e-006 | 1e-006 | 1e-006 | 1e-006 | 1e-006 | 0.0001 | 0.0001 | 0.0001 | 1e-006 |
| ContourSmoother::phase_0.cg_max_eps | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 |
| ContourSmoother::phase_0.cg_step_fraction | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 |
| ContourSmoother::phase_0.cg_rel_tol | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 |
| ContourSmoother::phase_0.cg_abs_tol | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 |
| ContourSmoother::phase_0.cg_quad_line_srch_rel_tol | 0.001 | 0.001 | 0.001 | 0.001 | 0.001 | 0.001 | 0.001 | 0.001 | 0.001 | 0.001 |
| ContourSmoother::phase_0.cg_max_step_size | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 |
| ContourSmoother::phase_0.cg_num_blind_steps | 50 | 50 | 50 | 50 | 50 | 50 | 50 | 50 | 50 | 50 |
| ContourSmoother::phase_0.cg_num_seeing_steps | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| ContourSmoother::phase_0.cg_blind_blend_latest | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 |
| ContourSmoother::phase_1.cg_line_search_type | 0 | 0 | 0 | 5 | 5 | 5 | 0 | 0 | 0 | 0 |
| ContourSmoother::phase_1.cg_iter_for_restart | 100 | 100 | 100 | 25 | 25 | 25 | 5 | 5 | 5 | 5 |
| ContourSmoother::phase_1.cg_min_iter | 50 | 50 | 50 | 50 | 50 | 50 | 50 | 50 | 50 | 50 |
| ContourSmoother::phase_1.cg_max_iter | 200 | 200 | 200 | 225 | 225 | 225 | 200 | 200 | 200 | 200 |
| ContourSmoother::phase_1.cg_knock_out_count_down | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 |
| ContourSmoother::phase_1.cg_use_eps_from_step | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| ContourSmoother::phase_1.cg_quad_line_srch_max_iter | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| ContourSmoother::phase_1.cg_min_eps | 1e-006 | 1e-006 | 1e-006 | 1e-006 | 1e-006 | 1e-006 | 0.0001 | 0.0001 | 0.0001 | 1e-006 |
| ContourSmoother::phase_1.cg_max_eps | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 |
| ContourSmoother::phase_1.cg_step_fraction | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 |
| ContourSmoother::phase_1.cg_rel_tol | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 |
| ContourSmoother::phase_1.cg_abs_tol | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 |
| ContourSmoother::phase_1.cg_quad_line_srch_rel_tol | 0.001 | 0.001 | 0.001 | 0.001 | 0.001 | 0.001 | 0.001 | 0.001 | 0.001 | 0.001 |
| ContourSmoother::phase_1.cg_max_step_size | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 |
| ContourSmoother::phase_1.cg_num_blind_steps | 50 | 50 | 50 | 50 | 50 | 50 | 50 | 50 | 50 | 50 |
| ContourSmoother::phase_1.cg_num_seeing_steps | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| ContourSmoother::phase_1.cg_blind_blend_latest | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 |
| ContourSmoother::phase_2.cg_line_search_type | 0 | 0 | 0 | 5 | 5 | 5 | 0 | 0 | 0 | 0 |
| ContourSmoother::phase_2.cg_iter_for_restart | 100 | 100 | 100 | 25 | 25 | 25 | 5 | 5 | 5 | 5 |
| ContourSmoother::phase_2.cg_min_iter | 20 | 20 | 20 | 20 | 20 | 20 | 20 | 20 | 20 | 20 |
| ContourSmoother::phase_2.cg_max_iter | 500 | 500 | 500 | 300 | 300 | 300 | 200 | 200 | 200 | 200 |
| ContourSmoother::phase_2.cg_knock_out_count_down | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 10 |
| ContourSmoother::phase_2.cg_use_eps_from_step | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| ContourSmoother::phase_2.cg_quad_line_srch_max_iter | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| ContourSmoother::phase_2.cg_min_eps | 1e-006 | 1e-006 | 1e-006 | 1e-006 | 1e-006 | 1e-006 | 0.0001 | 0.0001 | 0.0001 | 1e-006 |
| ContourSmoother::phase_2.cg_max_eps | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 |
| ContourSmoother::phase_2.cg_step_fraction | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 |
| ContourSmoother::phase_2.cg_rel_tol | 1e-005 | 1e-005 | 1e-005 | 2e-005 | 2e-005 | 2e-005 | 1e-005 | 1e-005 | 1e-005 | 1e-005 |
| ContourSmoother::phase_2.cg_abs_tol | 1e-005 | 1e-005 | 1e-005 | 0.01 | 0.01 | 0.01 | 1e-005 | 1e-005 | 1e-005 | 1e-005 |
| ContourSmoother::phase_2.cg_quad_line_srch_rel_tol | 0.001 | 0.001 | 0.001 | 0.001 | 0.001 | 0.001 | 0.001 | 0.001 | 0.001 | 0.001 |
| ContourSmoother::phase_2.cg_max_step_size | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 |
| ContourSmoother::phase_2.cg_num_blind_steps | 50 | 50 | 50 | 50 | 50 | 50 | 50 | 50 | 50 | 50 |
| ContourSmoother::phase_2.cg_num_seeing_steps | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| ContourSmoother::phase_2.cg_blind_blend_latest | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 |
| BezierFitter::max_iterations | 20 | 20 | 20 | 20 | 20 | 20 | 10 | 10 | 10 | 20 |
| BezierFitter::stat_thresh_initial | 1e-008 | 1e-008 | 1e-008 | 1e-008 | 1e-008 | 1e-008 | 0.0001 | 0.0001 | 0.0001 | 1e-008 |
| BezierFitter::stat_thresh_final | 0.7 | 0.6 | 0.5 | 0.2 | 0.2 | 0.2 | 10 | 3 | 0.5 | 0.2 |