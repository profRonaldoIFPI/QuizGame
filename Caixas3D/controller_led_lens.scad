// Lente difusora em PETG transparente para o anel de LEDs da caixa controladora
// Formato quadrado com cantos bem arredondados (squircle estilo ícones Samsung)
// e ondulações ópticas inspiradas em faróis de vidro antigos e lentes Fresnel

/* [Modo de Exportação] */
// Peça a gerar ("lens" = lente em PETG transparente, "drill_guide" = gabarito de furação)
part_mode = "lens"; // ["lens": Lente em PETG transparente, "drill_guide": Gabarito de furação]
// Girar 180° para imprimir a face frontal da lente em Z=0 sem suportes (desative para visualizar montada)
print_orientation = true;

/* [Dimensões e Formato da Lente (Squircle)] */
// Largura e altura externa da lente squircle (cabe na face plana de 45° da caixa) (mm)
lens_size = 44.0;
// Expoente da superelipse (2 = círculo, 3.4 = estilo ícone Samsung, maior = mais quadrado)
squircle_exponent = 3.4;
// Resolução do contorno squircle (número de segmentos)
squircle_steps = 128;
// Espessura da parede frontal sobre os LEDs (1,6 mm comporta ondulações + núcleo óptico sólido) (mm)
lens_face_thickness = 1.6;
// Profundidade da cavidade anelar acima do painel (deixa 1,6 mm livres abaixo dos prismas internos) (mm)
cavity_depth = 2.2;
// Chanfro 45° na borda frontal externa (imprime limpo sem suportes e destaca o brilho na borda) (mm)
front_chamfer = 1.4;
// Moldura plana ao redor da janela óptica na face frontal (garante boa adesão na mesa em Z=0) (mm)
bezel_border_width = 1.8;

/* [Ondulações Ópticas (Farol Antigo / Fresnel)] */
// Estilo óptico das ondulações na face frontal e na face interna sobre o anel
optical_style = "headlight_fresnel"; // ["headlight_fresnel": Farol antigo (frente) + Fresnel (interno), "fresnel": Lente Fresnel concêntrica (frente e interno), "headlight": Nervuras de farol antigo (frente e interno), "smooth": Lisa]
// Passo entre os sulcos frontais (mm)
outer_ripple_pitch = 2.4;
// Profundidade dos sulcos em V a 45° na face frontal (sem balanços para imprimir de cabeça para baixo) (mm)
outer_ripple_depth = 0.6;
// Passo entre os prismas Fresnel ou nervuras internas (mm)
inner_ripple_pitch = 2.0;
// Altura dos prismas Fresnel ou nervuras internas dentro da cavidade (mm)
inner_ripple_depth = 0.6;

/* [Referência do Anel de LEDs (controller_box_body.scad)] */
// Diâmetro externo do alojamento do anel na caixa (mm)
ring_outer_diameter = 32.6;
// Diâmetro da ilha central elevada na caixa (mm)
ring_inner_diameter = 17.4;
// Folga radial na borda externa da cavidade da lente (mm)
cavity_clearance = 0.2;
// Folga radial no apoio central em relação à ilha da caixa (mm)
center_boss_clearance = 0.3;
// Manter apoio central alinhado à ilha da caixa (confina a luz ao anel e sustenta o centro)
center_support_enabled = true;

/* [Pinos de Fixação no Painel] */
// Quantidade de pinos de fixação (1 = pino único central na ilha do anel; 2 = horizontais em ±X; 4 = diagonais)
pin_count = 1;
// Deslocamento angular inicial dos pinos (usado quando pin_count >= 2) (graus)
pin_angle_offset = 0;
// Diâmetro do círculo primitivo dos pinos (usado quando pin_count >= 2) (mm)
pin_pitch_diameter = 39.0;
// Diâmetro dos pinos macho (0,2 mm de folga para furos feitos com broca de 3,0 mm) (mm)
pin_diameter = 2.8;
// Comprimento dos pinos dentro da parede frontal (parede tem 5,2 mm; 4,8 mm não vaza para dentro) (mm)
pin_length = 4.8;
// Chanfro cônico na ponta dos pinos para facilitar o encaixe no painel (mm)
pin_tip_chamfer = 0.8;

/* [Gabarito de Furação (opcional)] */
// Espessura do disco squircle do gabarito de furação (mm)
guide_thickness = 4.0;
// Altura do ressalto anelar que encaixa no rebaixo vazio do anel para autocentrar o gabarito (mm)
guide_alignment_height = 2.0;
// Diâmetro dos furos-guia do gabarito (para broca de 3,0 mm) (mm)
guide_hole_diameter = 3.2;
// Diâmetro do furo central de conferência visual (mm)
guide_center_hole_diameter = 4.0;

/* [Qualidade da Malha] */
$fn = 64;

/* [Geometria Derivada] */
total_lens_height = lens_face_thickness + cavity_depth;
cavity_outer_diameter = ring_outer_diameter + 2 * cavity_clearance;
cavity_inner_diameter = ring_inner_diameter - 2 * center_boss_clearance;
pin_angles = [
    for (i = [0 : pin_count - 1])
        pin_angle_offset + (pin_count == 4 ? 45 : 0) + i * 360 / pin_count
];

function sgn(v) = v < 0 ? -1 : (v > 0 ? 1 : 0);
function lens_size() = lens_size;
function lens_outer_diameter() = lens_size;
function lens_total_height() = total_lens_height;
function lens_pin_pitch_diameter() = pin_pitch_diameter;
function lens_pin_diameter() = pin_diameter;
function lens_pin_length() = pin_length;

module squircle_2d(size, exp = squircle_exponent, steps = squircle_steps) {
    a = size / 2;
    p = 2 / exp;
    polygon([
        for (i = [0 : steps - 1])
            let(ang = i * 360 / steps, ca = cos(ang), sa = sin(ang))
            [a * sgn(ca) * pow(abs(ca), p), a * sgn(sa) * pow(abs(sa), p)]
    ]);
}

module opt_window_2d() {
    c = max(0, min(front_chamfer, total_lens_height - 0.6));
    offset(r = -(c + bezel_border_width))
        squircle_2d(lens_size, squircle_exponent, squircle_steps);
}

module lens_outer_shell() {
    c = max(0, min(front_chamfer, total_lens_height - 0.6));
    base_h = total_lens_height - c;

    union() {
        linear_extrude(height = base_h)
            squircle_2d(lens_size, squircle_exponent, squircle_steps);

        if (c > 0) {
            hull() {
                translate([0, 0, base_h - 0.01])
                    linear_extrude(height = 0.01)
                        squircle_2d(lens_size, squircle_exponent, squircle_steps);
                translate([0, 0, total_lens_height - 0.01])
                    linear_extrude(height = 0.01)
                        offset(r = -c)
                            squircle_2d(lens_size, squircle_exponent, squircle_steps);
            }
        }
    }
}

module lens_cavity() {
    translate([0, 0, -0.1]) {
        if (center_support_enabled) {
            difference() {
                cylinder(h = cavity_depth + 0.1, d = cavity_outer_diameter);
                translate([0, 0, -0.1])
                    cylinder(h = cavity_depth + 0.3, d = cavity_inner_diameter);
            }
        } else {
            cylinder(h = cavity_depth + 0.1, d = cavity_outer_diameter);
        }
    }
}

module outer_headlight_flutes_cut() {
    d_out = min(outer_ripple_depth, lens_face_thickness - 0.6, outer_ripple_pitch / 2 - 0.25);
    n_half = ceil(lens_size / 2 / outer_ripple_pitch);

    if (d_out > 0.05) {
        intersection() {
            translate([0, 0, total_lens_height - d_out - 0.5])
                linear_extrude(height = d_out + 1.5)
                    opt_window_2d();

            rotate([90, 0, 0])
                linear_extrude(height = lens_size + 2, center = true)
                    for (i = [-n_half : n_half]) {
                        x_c = (i + 0.5) * outer_ripple_pitch;
                        polygon([
                            [x_c, total_lens_height - d_out],
                            [x_c - (d_out + 0.1), total_lens_height + 0.1],
                            [x_c + (d_out + 0.1), total_lens_height + 0.1]
                        ]);
                    }
        }
    }
}

module outer_fresnel_grooves_cut() {
    d_out = min(outer_ripple_depth, lens_face_thickness - 0.6, outer_ripple_pitch / 2 - 0.25);
    r_max = ceil(lens_size * 0.75 / outer_ripple_pitch);

    if (d_out > 0.05) {
        intersection() {
            translate([0, 0, total_lens_height - d_out - 0.5])
                linear_extrude(height = d_out + 1.5)
                    opt_window_2d();

            rotate_extrude(angle = 360)
                for (k = [1 : r_max]) {
                    r_k = k * outer_ripple_pitch;
                    if (r_k - (d_out + 0.1) > 0.2) {
                        polygon([
                            [r_k, total_lens_height - d_out],
                            [r_k + d_out + 0.1, total_lens_height + 0.1],
                            [r_k - (d_out + 0.1), total_lens_height + 0.1]
                        ]);
                    }
                }
        }
    }
}

module inner_fresnel_prisms() {
    d_in = min(inner_ripple_depth, cavity_depth - 1.0);
    r_start = center_support_enabled ? cavity_inner_diameter / 2 : 0.2;
    r_end = cavity_outer_diameter / 2;
    n_rings = ceil((r_end - r_start) / inner_ripple_pitch);

    valid_ranges = [
        for (k = [0 : n_rings - 1])
            let(r0 = r_start + k * inner_ripple_pitch, r1 = min(r_end, r0 + inner_ripple_pitch))
            if (r1 - r0 >= 0.6) [r0, r1]
    ];

    if (d_in > 0.05 && len(valid_ranges) > 0) {
        r_last_end = valid_ranges[len(valid_ranges) - 1][1];
        sawtooth_pts = [
            for (rg = valid_ranges)
                let(
                    r0 = rg[0],
                    span = rg[1] - rg[0],
                    w_steep = min(0.25, span * 0.15),
                    w_tip = min(0.35, span * 0.25)
                )
                each [
                    [r0, cavity_depth],
                    [r0 + w_steep, cavity_depth - d_in],
                    [r0 + w_steep + w_tip, cavity_depth - d_in]
                ]
        ];
        closing_pts = [
            [r_last_end, cavity_depth],
            [r_last_end, cavity_depth + 0.15],
            [r_start, cavity_depth + 0.15]
        ];

        rotate_extrude(angle = 360)
            polygon(concat(sawtooth_pts, closing_pts));
    }
}

module inner_headlight_flutes() {
    d_in = min(inner_ripple_depth, cavity_depth - 1.0);
    r_start = center_support_enabled ? cavity_inner_diameter / 2 : 0;
    r_end = cavity_outer_diameter / 2;
    n_half = ceil(r_end / inner_ripple_pitch);

    if (d_in > 0.05) {
        intersection() {
            translate([0, 0, cavity_depth - d_in - 0.1]) {
                if (center_support_enabled) {
                    difference() {
                        cylinder(h = d_in + 0.25, r = r_end);
                        translate([0, 0, -0.1])
                            cylinder(h = d_in + 0.45, r = r_start);
                    }
                } else {
                    cylinder(h = d_in + 0.25, r = r_end);
                }
            }

            rotate([0, -90, 0])
                linear_extrude(height = cavity_outer_diameter + 2, center = true)
                    for (i = [-n_half : n_half]) {
                        y_c = i * inner_ripple_pitch;
                        w_half = min(inner_ripple_pitch * 0.42, d_in + 0.2);
                        w_tip = w_half * 0.35;
                        polygon([
                            [cavity_depth + 0.15, y_c - w_half],
                            [cavity_depth + 0.15, y_c + w_half],
                            [cavity_depth, y_c + w_half],
                            [cavity_depth - d_in, y_c + w_tip],
                            [cavity_depth - d_in, y_c - w_tip],
                            [cavity_depth, y_c - w_half]
                        ]);
                    }
        }
    }
}

module mounting_pin(stem_top = 0.2) {
    tip_c = max(0, min(pin_tip_chamfer, pin_length - 0.5));
    body_h = pin_length - tip_c;
    d_tip = max(1.0, pin_diameter - 2 * tip_c);

    union() {
        // Corpo cilíndrico do pino (avança até stem_top na lente para união sólida)
        translate([0, 0, -body_h])
            cylinder(h = body_h + stem_top, d = pin_diameter);

        // Ponta cônica chanfrada para facilitar a entrada nos furos do painel
        if (tip_c > 0) {
            translate([0, 0, -pin_length])
                cylinder(h = tip_c + 0.02, d1 = d_tip, d2 = pin_diameter);
        }
    }
}

module controller_led_lens_body() {
    union() {
        difference() {
            lens_outer_shell();
            lens_cavity();

            if (optical_style == "headlight_fresnel" || optical_style == "headlight") {
                outer_headlight_flutes_cut();
            } else if (optical_style == "fresnel") {
                outer_fresnel_grooves_cut();
            }
        }

        if (optical_style == "headlight_fresnel" || optical_style == "fresnel") {
            inner_fresnel_prisms();
        } else if (optical_style == "headlight") {
            inner_headlight_flutes();
        }
    }
}

module controller_led_lens() {
    r_pin = pin_pitch_diameter / 2;

    union() {
        controller_led_lens_body();

        if (pin_count == 1) {
            mounting_pin(center_support_enabled ? 0.2 : cavity_depth + 0.2);
        } else if (pin_count > 1) {
            for (a = pin_angles) {
                translate([r_pin * cos(a), r_pin * sin(a), 0])
                    mounting_pin();
            }
        }
    }
}

module drill_guide() {
    r_pin = pin_pitch_diameter / 2;
    boss_od = ring_outer_diameter - 0.4;
    boss_id = ring_inner_diameter + 0.4;

    difference() {
        union() {
            // Disco squircle do gabarito apoiado na parede frontal do painel
            linear_extrude(height = guide_thickness)
                squircle_2d(lens_size, squircle_exponent, squircle_steps);

            // Ressalto anelar para autocentrar no alojamento vazio do anel de LEDs
            if (guide_alignment_height > 0) {
                translate([0, 0, -guide_alignment_height])
                    difference() {
                        cylinder(h = guide_alignment_height + 0.2, d = boss_od);
                        translate([0, 0, -0.1])
                            cylinder(h = guide_alignment_height + 0.4, d = boss_id);
                    }
            }
        }

        // Furos-guia para broca de 3,0 mm
        if (pin_count == 1) {
            translate([0, 0, -guide_alignment_height - 1])
                cylinder(h = guide_thickness + guide_alignment_height + 2, d = guide_hole_diameter);
        } else if (pin_count > 1) {
            for (a = pin_angles) {
                translate([r_pin * cos(a), r_pin * sin(a), -guide_alignment_height - 1])
                    cylinder(h = guide_thickness + guide_alignment_height + 2, d = guide_hole_diameter);
            }

            // Furo central de visualização
            if (guide_center_hole_diameter > 0) {
                translate([0, 0, -guide_alignment_height - 1])
                    cylinder(h = guide_thickness + guide_alignment_height + 2, d = guide_center_hole_diameter);
            }
        }
    }
}

if (part_mode == "drill_guide") {
    if (print_orientation) {
        translate([0, 0, guide_thickness])
            rotate([180, 0, 0])
                drill_guide();
    } else {
        drill_guide();
    }
} else {
    if (print_orientation) {
        translate([0, 0, total_lens_height])
            rotate([180, 0, 0])
                controller_led_lens();
    } else {
        controller_led_lens();
    }
}
