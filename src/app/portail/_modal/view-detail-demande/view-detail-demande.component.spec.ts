import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewDetailDemandeComponent } from './view-detail-demande.component';

describe('ViewDetailDemandeComponent', () => {
  let component: ViewDetailDemandeComponent;
  let fixture: ComponentFixture<ViewDetailDemandeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ViewDetailDemandeComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ViewDetailDemandeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
